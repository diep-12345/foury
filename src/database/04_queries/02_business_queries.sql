-- ÁNH XẠ CÁC QUERY NGHIỆP VỤ ĐANG ĐƯỢC BACKEND SỬ DỤNG
--
-- Đây là tài liệu SQL để đối chiếu với code backend, không được ứng dụng nạp
-- trực tiếp. Các API dùng SQLAlchemy ORM sẽ phát sinh SQL tương đương; Q5 và Q6
-- là raw SQL chạy trực tiếp trong app/repositories/report_repository.py.
-- Các tham số keyword/color được chuẩn hóa và escape theo app/utils/search.py.

-- Q1. Danh sách sản phẩm
-- API: GET /api/products
-- Ánh xạ: routers/products.get_product_list
--         -> services/product_service.get_products
--         -> repositories/product_repository.get_all_products
-- Backend chạy câu COUNT riêng, câu lấy trang dưới đây, sau đó eager-load
-- variants/images và lấy favorite_ids riêng nếu người dùng đã đăng nhập.
WITH filtered_products AS (
    SELECT p.*
    FROM products p
    WHERE p.status = 'active'
      AND (
          CAST(:exclude_ids AS integer[]) IS NULL
          OR p.product_id <> ALL(CAST(:exclude_ids AS integer[]))
      )
      AND (
          CAST(:category_id AS integer) IS NULL
          OR p.category_id = CAST(:category_id AS integer)
      )
      AND (
          CAST(:min_price AS numeric) IS NULL
          OR COALESCE(p.sale_price, p.base_price) >= CAST(:min_price AS numeric)
      )
      AND (
          CAST(:max_price AS numeric) IS NULL
          OR COALESCE(p.sale_price, p.base_price) <= CAST(:max_price AS numeric)
      )
      AND (
          CAST(:keyword AS text) IS NULL
          OR regexp_replace(
              translate(
                  lower(p.name),
                  'áàảãạăắằẳẵặâấầẩẫậđéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵ',
                  'aaaaaaaaaaaaaaaaadeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyy'
              ),
              '\s+',
              '',
              'g'
          ) ILIKE '%' || CAST(:keyword AS text) || '%' ESCAPE '\'
      )
      AND (
          (
              CAST(:size AS text) IS NULL
              AND CAST(:color AS text) IS NULL
          )
          OR EXISTS (
              SELECT 1
              FROM product_variants pv
              WHERE pv.product_id = p.product_id
                AND (
                    CAST(:size AS text) IS NULL
                    OR pv.size = CAST(:size AS text)
                )
                AND (
                    CAST(:color AS text) IS NULL
                    OR regexp_replace(
                        translate(
                            lower(pv.color),
                            'áàảãạăắằẳẵặâấầẩẫậđéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵ',
                            'aaaaaaaaaaaaaaaaadeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyy'
                        ),
                        '\s+',
                        '',
                        'g'
                    ) ILIKE '%' || CAST(:color AS text) || '%' ESCAPE '\'
                )
          )
      )
)
SELECT *
FROM filtered_products p
ORDER BY
    CASE WHEN :sort = 'price_asc'
        THEN COALESCE(p.sale_price, p.base_price) END ASC,
    CASE WHEN :sort = 'price_desc'
        THEN COALESCE(p.sale_price, p.base_price) END DESC,
    CASE WHEN :sort NOT IN ('price_asc', 'price_desc')
        THEN p.created_at END DESC,
    CASE WHEN :sort IN ('price_asc', 'price_desc')
        THEN p.product_id END ASC,
    CASE WHEN :sort NOT IN ('price_asc', 'price_desc')
        THEN p.product_id END DESC
LIMIT :limit OFFSET :offset;

-- Q2. Đọc giỏ hàng của người dùng
-- API: GET /api/cart
-- Ánh xạ: routers/cart.get_cart -> services/cart_service.get_my_cart
--         -> repositories/cart_repository.get_cart_items
-- Backend tìm cart theo user_id trước; nếu chưa có thì tạo cart. Sau đó ORM
-- eager-load variant/product. Giá dòng, subtotal và total_items được tính ở service.
SELECT
    ci.cart_item_id,
    ci.quantity,
    pv.variant_id,
    pv.product_id,
    pv.size,
    pv.color,
    pv.sku,
    pv.stock_quantity,
    p.name AS product_name,
    p.base_price,
    p.sale_price
FROM carts c
JOIN cart_items ci ON ci.cart_id = c.cart_id
JOIN product_variants pv ON pv.variant_id = ci.variant_id
JOIN products p ON p.product_id = pv.product_id
WHERE c.user_id = :user_id;

-- Q3. Sản phẩm đã giao nhưng chưa được đánh giá
-- API: GET /reviews/pending
-- Ánh xạ: routers/reviews.get_pending_reviews
--         -> services/review_service.get_pending_reviews
--         -> repositories/review_repository.get_pending_review_items
SELECT
    oi.order_item_id,
    oi.order_id,
    pv.product_id,
    oi.product_name,
    oi.variant_info,
    oi.image_url,
    oi.quantity
FROM order_items oi
JOIN orders o ON o.order_id = oi.order_id
JOIN product_variants pv ON pv.variant_id = oi.variant_id
LEFT JOIN reviews r ON r.order_item_id = oi.order_item_id
WHERE o.user_id = :user_id
  AND o.status = 'delivered'
  AND oi.variant_id IS NOT NULL
  AND r.review_id IS NULL
ORDER BY o.updated_at DESC, oi.order_item_id ASC;

-- Q4. Danh sách đơn hàng quản trị
-- API: GET /api/admin/orders
-- Ánh xạ: routers/admin.get_orders_api
--         -> services/order_service.get_admin_orders
--         -> repositories/order_repository.get_all_orders
-- Backend chạy COUNT với cùng bộ lọc, sau đó lấy trang đơn; items được eager-load
-- bằng SELECT riêng và voucher được join để tạo OrderListResponse.
SELECT COUNT(o.order_id)
FROM orders o
WHERE (CAST(:status AS text) IS NULL OR o.status = CAST(:status AS text))
  AND (
      CAST(:payment_status AS text) IS NULL
      OR o.payment_status = CAST(:payment_status AS text)
  )
  AND (
      CAST(:keyword AS text) IS NULL
      OR o.shipping_name ILIKE '%' || CAST(:keyword AS text) || '%'
      OR o.shipping_phone ILIKE '%' || CAST(:keyword AS text) || '%'
      OR o.shipping_address ILIKE '%' || CAST(:keyword AS text) || '%'
      OR CAST(o.order_id AS text) ILIKE '%' || CAST(:keyword AS text) || '%'
  )
  AND (CAST(:date_from AS timestamptz) IS NULL OR o.created_at >= CAST(:date_from AS timestamptz))
  AND (CAST(:date_to AS timestamptz) IS NULL OR o.created_at <= CAST(:date_to AS timestamptz));

SELECT o.*, v.code AS voucher_code
FROM orders o
LEFT JOIN vouchers v ON v.voucher_id = o.voucher_id
WHERE (CAST(:status AS text) IS NULL OR o.status = CAST(:status AS text))
  AND (
      CAST(:payment_status AS text) IS NULL
      OR o.payment_status = CAST(:payment_status AS text)
  )
  AND (
      CAST(:keyword AS text) IS NULL
      OR o.shipping_name ILIKE '%' || CAST(:keyword AS text) || '%'
      OR o.shipping_phone ILIKE '%' || CAST(:keyword AS text) || '%'
      OR o.shipping_address ILIKE '%' || CAST(:keyword AS text) || '%'
      OR CAST(o.order_id AS text) ILIKE '%' || CAST(:keyword AS text) || '%'
  )
  AND (CAST(:date_from AS timestamptz) IS NULL OR o.created_at >= CAST(:date_from AS timestamptz))
  AND (CAST(:date_to AS timestamptz) IS NULL OR o.created_at <= CAST(:date_to AS timestamptz))
ORDER BY o.created_at DESC, o.order_id DESC
LIMIT :limit OFFSET :offset;

-- Q5. Top sản phẩm bán ròng theo danh mục
-- API: GET /api/admin/reports/top-products
-- Ánh xạ trực tiếp: routers/reports.top_products
--                  -> repositories/report_repository.TOP_PRODUCTS_QUERY
-- Đây là raw SQL chạy thật, đọc view v_order_item_sales. top là số hạng tối đa
-- trong mỗi danh mục; DENSE_RANK có thể trả nhiều hơn top khi đồng hạng.
WITH sales AS (
    SELECT
        category_id,
        category_name,
        product_id,
        product_name,
        thumbnail_url,
        SUM(net_quantity) AS total_sold,
        SUM(gross_revenue) AS gross_revenue,
        SUM(discount_amount) AS total_discount,
        SUM(net_revenue) AS net_revenue
    FROM v_order_item_sales
    WHERE category_id IS NOT NULL
      AND product_id IS NOT NULL
      AND net_quantity > 0
      AND (
          CAST(:start_date AS date) IS NULL
          OR delivered_at >= (
              CAST(:start_date AS date)::timestamp
              AT TIME ZONE 'Asia/Ho_Chi_Minh'
          )
      )
      AND (
          CAST(:end_date AS date) IS NULL
          OR delivered_at < (
              (CAST(:end_date AS date) + 1)::timestamp
              AT TIME ZONE 'Asia/Ho_Chi_Minh'
          )
      )
    GROUP BY
        category_id,
        category_name,
        product_id,
        product_name,
        thumbnail_url
),
ranked AS (
    SELECT
        sales.*,
        DENSE_RANK() OVER (
            PARTITION BY category_id
            ORDER BY total_sold DESC, net_revenue DESC
        ) AS rank_in_category
    FROM sales
)
SELECT
    category_id,
    category_name,
    product_id,
    product_name,
    thumbnail_url,
    total_sold,
    gross_revenue,
    total_discount,
    net_revenue,
    rank_in_category
FROM ranked
WHERE rank_in_category <= :top
ORDER BY category_id, rank_in_category, product_id;

-- Q6. Doanh thu thực thu theo ngày giao hàng
-- API: GET /api/admin/reports/revenue
-- Ánh xạ trực tiếp: routers/reports.revenue
--                  -> repositories/report_repository.REVENUE_BY_DAY_QUERY
-- Đây là raw SQL chạy thật; cumulative_revenue được tính trong khoảng lọc đã chọn.
WITH delivered AS (
    SELECT
        order_id,
        MIN(created_at) AS delivered_at
    FROM order_status_history
    WHERE new_status = 'delivered'
    GROUP BY order_id
),
refunded AS (
    SELECT
        rr.order_id,
        SUM(rf.amount) AS refunded_amount
    FROM refunds rf
    JOIN return_requests rr ON rr.return_id = rf.return_id
    GROUP BY rr.order_id
),
daily AS (
    SELECT
        DATE(d.delivered_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS order_date,
        COUNT(*) AS total_orders,
        SUM(GREATEST(o.total_amount - COALESCE(r.refunded_amount, 0), 0)) AS daily_amount
    FROM orders o
    JOIN delivered d ON d.order_id = o.order_id
    LEFT JOIN refunded r ON r.order_id = o.order_id
    WHERE (
        CAST(:start_date AS date) IS NULL
        OR d.delivered_at >= (
            CAST(:start_date AS date)::timestamp
            AT TIME ZONE 'Asia/Ho_Chi_Minh'
        )
    )
      AND (
        CAST(:end_date AS date) IS NULL
        OR d.delivered_at < (
            (CAST(:end_date AS date) + 1)::timestamp
            AT TIME ZONE 'Asia/Ho_Chi_Minh'
        )
    )
    GROUP BY 1
)
SELECT
    order_date,
    total_orders,
    daily_amount,
    SUM(daily_amount) OVER (ORDER BY order_date) AS cumulative_revenue
FROM daily
ORDER BY order_date;

-- Q7. Danh sách voucher đã cấp cho người dùng
-- API: GET /api/users/me/vouchers
-- Ánh xạ: routers/users.get_my_vouchers_api
--         -> services/voucher_service.get_user_vouchers
--         -> repositories/voucher_repository.get_user_vouchers
-- API trả mọi trạng thái voucher của user, không chỉ voucher đủ điều kiện checkout.
SELECT uv.*, v.*
FROM user_vouchers uv
LEFT JOIN vouchers v ON v.voucher_id = uv.voucher_id
WHERE uv.user_id = :user_id
ORDER BY uv.assigned_at DESC;

-- Q8. Các truy vấn kiểm tra voucher trong checkout
-- API: POST /orders/checkout hoặc POST /orders
-- Ánh xạ: services/order_service.get_checkout_data
--         -> services/voucher_service.validate_user_voucher
-- Đây là nhiều ORM query và kiểm tra ở Python, không phải một query lấy danh sách
-- voucher hợp lệ. FOR UPDATE được dùng trong luồng tạo đơn để tránh dùng đồng thời.
SELECT *
FROM user_vouchers
WHERE user_id = :user_id
  AND user_voucher_id = :user_voucher_id
FOR UPDATE;

SELECT *
FROM vouchers
WHERE voucher_id = :voucher_id
FOR UPDATE;

SELECT COUNT(*)
FROM user_vouchers
WHERE user_id = :user_id
  AND voucher_id = :voucher_id
  AND status = 'used';

-- Chỉ chạy khi voucher có yêu cầu hạng thành viên; mức giảm được tính trong service.
SELECT tier_id
FROM users
WHERE user_id = :user_id;

SELECT tier_level
FROM membership_tiers
WHERE tier_id = :min_tier_id;

SELECT tier_level
FROM membership_tiers
WHERE tier_id = :current_tier_id;

-- Q9. Lịch sử đơn hàng của người dùng hiện tại
-- API: GET /orders/my
-- Ánh xạ: routers/orders.get_my_orders
--         -> services/order_service.get_my_orders
--         -> repositories/order_repository.get_orders_by_user
-- Backend chạy COUNT riêng, sau đó lấy trang; ORM eager-load items và voucher.
SELECT COUNT(o.order_id)
FROM orders o
WHERE o.user_id = :user_id
  AND (CAST(:status AS text) IS NULL OR o.status = CAST(:status AS text));

SELECT o.*, v.code AS voucher_code
FROM orders o
LEFT JOIN vouchers v ON v.voucher_id = o.voucher_id
WHERE o.user_id = :user_id
  AND (CAST(:status AS text) IS NULL OR o.status = CAST(:status AS text))
ORDER BY o.created_at DESC, o.order_id DESC
LIMIT :limit OFFSET :offset;

SELECT oi.*
FROM order_items oi
WHERE oi.order_id = ANY(CAST(:order_ids AS integer[]));
