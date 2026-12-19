-- Tìm kiếm, lọc sản phẩm theo danh mục, khoảng giá, từ khóa và phân trang
-- Đầu vào mẫu: category_slug = 'ao-thun', min_price = 100000, max_price = 500000, keyword = 'cotton', limit = 12, offset = 0
SELECT
    vpc.product_id,
    vpc.product_name,
    vpc.category_name,
    vpc.base_price,
    vpc.sale_price,
    vpc.effective_price,
    vpc.total_stock,
    vpc.primary_image_url,
    vpc.avg_rating,
    vpc.review_count
FROM v_product_catalog vpc
WHERE vpc.status = 'active'
  AND vpc.total_stock > 0
  AND (:category_slug IS NULL OR vpc.category_slug = :category_slug)
  AND (:min_price IS NULL OR vpc.effective_price >= :min_price)
  AND (:max_price IS NULL OR vpc.effective_price <= :max_price)
  AND (:keyword IS NULL OR vpc.product_name ILIKE '%' || :keyword || '%')
ORDER BY vpc.created_at DESC
LIMIT :limit OFFSET :offset;

-- Lấy chi tiết giỏ hàng hiện tại của một người dùng kèm cảnh báo tồn kho
-- Đầu vào mẫu: user_id = 1
SELECT
    ci.cart_item_id,
    pv.variant_id,
    p.product_id,
    p.name AS product_name,
    pv.size,
    pv.color,
    pv.sku,
    ci.quantity,
    pv.stock_quantity,
    COALESCE(p.sale_price, p.base_price) AS unit_price,
    (ci.quantity * COALESCE(p.sale_price, p.base_price)) AS line_total,
    (ci.quantity <= pv.stock_quantity AND p.status = 'active') AS is_available,
    pi.image_url
FROM carts c
JOIN cart_items ci ON ci.cart_id = c.cart_id
JOIN product_variants pv ON pv.variant_id = ci.variant_id
JOIN products p ON p.product_id = pv.product_id
LEFT JOIN product_images pi ON pi.product_id = p.product_id AND pi.is_primary = TRUE
WHERE c.user_id = :user_id
ORDER BY ci.cart_item_id DESC;

-- Liệt kê các sản phẩm đã được giao thành công cho user nhưng user CHƯA viết đánh giá
-- Đầu vào mẫu: user_id = 1
SELECT
    oi.order_item_id,
    o.order_id,
    o.created_at AS ordered_at,
    pv.product_id,
    oi.product_name,
    oi.variant_info,
    oi.unit_price
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN product_variants pv ON pv.variant_id = oi.variant_id
WHERE o.user_id = :user_id
  AND o.status = 'delivered'
  AND NOT EXISTS (
      SELECT 1
      FROM reviews r
      WHERE r.order_item_id = oi.order_item_id
  )
ORDER BY o.created_at DESC;



-- Mục đích: Tìm nhóm khách hàng thân thiết (VIP) có từ 3 đơn đã thanh toán trở lên và tổng chi tiêu >= 2.000.000đ
-- Đầu vào mẫu: min_orders = 3, min_spent = 2000000
SELECT
    u.user_id,
    u.full_name,
    u.email,
    u.phone,
    COUNT(o.order_id) AS completed_orders,
    SUM(o.total_amount) AS total_spent,
    MAX(o.created_at) AS last_order_at
FROM users u
JOIN orders o ON o.user_id = u.user_id
WHERE o.status IN ('delivered', 'shipping', 'confirmed')
  AND o.payment_status = 'paid'
GROUP BY u.user_id, u.full_name, u.email, u.phone
HAVING COUNT(o.order_id) >= :min_orders
   AND SUM(o.total_amount) >= :min_spent
ORDER BY total_spent DESC;


-- Xếp hạng Top 3 sản phẩm bán chạy nhất trong TỪNG danh mục dựa trên số lượng đã bán
WITH product_sales AS (
    SELECT
        p.category_id,
        c.name AS category_name,
        p.product_id,
        p.name AS product_name,
        SUM(oi.quantity) AS total_sold,
        SUM(oi.quantity * oi.unit_price) AS gross_revenue
    FROM order_items oi
    JOIN orders o ON o.order_id = oi.order_id
    JOIN product_variants pv ON pv.variant_id = oi.variant_id
    JOIN products p ON p.product_id = pv.product_id
    JOIN categories c ON c.category_id = p.category_id
    WHERE o.status NOT IN ('cancelled', 'returned')
    GROUP BY p.category_id, c.name, p.product_id, p.name
),
ranked_products AS (
    SELECT
        *,
        DENSE_RANK() OVER (PARTITION BY category_id ORDER BY total_sold DESC, gross_revenue DESC) AS rank_in_category
    FROM product_sales
)
SELECT
    category_name,
    product_id,
    product_name,
    total_sold,
    gross_revenue,
    rank_in_category
FROM ranked_products
WHERE rank_in_category <= 3
ORDER BY category_id, rank_in_category;

-- Theo dõi doanh thu theo ngày và doanh thu lũy kế trong khoảng thời gian chọn
-- Đầu vào mẫu: start_date = '2026-01-01', end_date = '2026-12-31'
WITH daily_revenue AS (
    SELECT
        DATE(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS order_date,
        COUNT(*) AS total_orders,
        SUM(total_amount) AS daily_amount
    FROM orders
    WHERE status NOT IN ('cancelled', 'returned')
      AND created_at >= :start_date::timestamptz
      AND created_at < :end_date::timestamptz
    GROUP BY DATE(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')
)
SELECT
    order_date,
    total_orders,
    daily_amount,
    SUM(daily_amount) OVER (ORDER BY order_date) AS cumulative_revenue
FROM daily_revenue
ORDER BY order_date ASC;

-- Lấy danh sách các voucher hợp lệ trong ví của user có thể áp dụng cho giỏ hàng hiện tại (theo hạng thành viên & ràng buộc giá)
-- Đầu vào mẫu: user_id = 1, cart_subtotal = 650000
SELECT
    v.voucher_id,
    v.code,
    v.title,
    mt.name AS min_tier_name,
    v.discount_type,
    v.discount_value,
    v.min_order_amount,
    v.max_discount_amount,
    CASE
        WHEN v.discount_type = 'fixed' THEN LEAST(v.discount_value, :cart_subtotal)
        ELSE LEAST(
            ROUND(:cart_subtotal * v.discount_value / 100.0),
            COALESCE(v.max_discount_amount, :cart_subtotal)
        )
    END AS estimated_discount
FROM user_vouchers uv
JOIN users u ON u.user_id = uv.user_id
JOIN membership_tiers u_mt ON u_mt.tier_id = u.tier_id
JOIN vouchers v ON v.voucher_id = uv.voucher_id
LEFT JOIN membership_tiers mt ON mt.tier_id = v.min_tier_id
WHERE uv.user_id = :user_id
  AND uv.status = 'available'
  AND v.is_active = TRUE
  AND CURRENT_TIMESTAMP BETWEEN v.start_at AND v.end_at
  AND (v.usage_limit IS NULL OR v.used_count < v.usage_limit)
  AND COALESCE(mt.tier_level, 1) <= u_mt.tier_level
  AND v.min_order_amount <= :cart_subtotal
ORDER BY estimated_discount DESC;

-- Xem danh sách đơn hàng của user kèm trạng thái gần nhất và số lượng sản phẩm
-- Đầu vào mẫu: user_id = 1, status_filter = NULL, limit = 10, offset = 0
SELECT
    vos.order_id,
    vos.order_status,
    vos.payment_method,
    vos.payment_status,
    vos.total_amount,
    vos.discount_amount,
    vos.voucher_code,
    vos.total_items,
    vos.total_quantity,
    vos.return_request_status,
    vos.created_at,
    (
        SELECT osh.note
        FROM order_status_history osh
        WHERE osh.order_id = vos.order_id
        ORDER BY osh.created_at DESC
        LIMIT 1
    ) AS latest_status_note
FROM v_order_summary vos
WHERE vos.user_id = :user_id
  AND (:status_filter IS NULL OR vos.order_status = :status_filter)
ORDER BY vos.created_at DESC
LIMIT :limit OFFSET :offset;
