-- View 1: Tổng hợp thông tin danh mục sản phẩm hiển thị trên Trang chủ
-- Bao gồm: giá bán thực tế, tổng tồn kho các biến thể, ảnh đại diện, điểm đánh giá trung bình
CREATE OR REPLACE VIEW v_product_catalog AS
SELECT
    p.product_id,
    p.name AS product_name,
    p.category_id,
    c.name AS category_name,
    c.slug AS category_slug,
    p.base_price,
    p.sale_price,
    COALESCE(p.sale_price, p.base_price) AS effective_price,
    p.status,
    p.created_at,
    COALESCE(v_stock.total_stock, 0) AS total_stock,
    COALESCE(v_stock.variant_count, 0) AS variant_count,
    pi.image_url AS primary_image_url,
    ROUND(COALESCE(r_stat.avg_rating, 0), 2) AS avg_rating,
    COALESCE(r_stat.review_count, 0) AS review_count
FROM products p
JOIN categories c ON c.category_id = p.category_id
LEFT JOIN (
    SELECT
        product_id,
        SUM(stock_quantity) AS total_stock,
        COUNT(*) AS variant_count
    FROM product_variants
    GROUP BY product_id
) v_stock ON v_stock.product_id = p.product_id
LEFT JOIN product_images pi
    ON pi.product_id = p.product_id AND pi.is_primary = TRUE
LEFT JOIN (
    SELECT
        product_id,
        AVG(rating)::NUMERIC(3, 2) AS avg_rating,
        COUNT(*) AS review_count
    FROM reviews
    WHERE status = 'visible'
    GROUP BY product_id
) r_stat ON r_stat.product_id = p.product_id;


-- View 2: Tổng hợp đơn hàng kèm thông tin khách hàng, voucher và trạng thái hoàn hàng
CREATE OR REPLACE VIEW v_order_summary AS
SELECT
    o.order_id,
    o.user_id,
    u.full_name AS customer_name,
    u.email AS customer_email,
    o.shipping_name,
    o.shipping_phone,
    o.total_amount,
    o.shipping_fee,
    o.discount_amount,
    v.code AS voucher_code,
    o.payment_method,
    o.payment_status,
    o.status AS order_status,
    o.created_at,
    COALESCE(oi_stat.total_items, 0) AS total_items,
    COALESCE(oi_stat.total_quantity, 0) AS total_quantity,
    rr.status AS return_request_status,
    rr.processing_status AS return_processing_status,
    rr.refund_status,
    rf.amount AS refund_amount,
    rf.refunded_at
FROM orders o
JOIN users u ON u.user_id = o.user_id
LEFT JOIN vouchers v ON v.voucher_id = o.voucher_id
LEFT JOIN (
    SELECT
        order_id,
        COUNT(*) AS total_items,
        SUM(quantity) AS total_quantity
    FROM order_items
    GROUP BY order_id
) oi_stat ON oi_stat.order_id = o.order_id
LEFT JOIN return_requests rr ON rr.order_id = o.order_id
LEFT JOIN refunds rf ON rf.return_id = rr.return_id;


-- View 3: Tổng quan hạng thành viên, chu kỳ 1 năm và ví voucher khả dụng của từng khách hàng
DROP VIEW IF EXISTS v_user_membership;

CREATE OR REPLACE VIEW v_user_membership AS
SELECT
    u.user_id,
    u.full_name,
    u.email,
    mt.code AS tier_code,
    mt.name AS tier_name,
    mt.tier_level,
    u.total_spent,
    u.completed_orders_count,
    u.last_delivered_order_at,
    u.tier_updated_at,
    u.last_tier_reviewed_at,
    (GREATEST(
        COALESCE(u.last_delivered_order_at, u.created_at),
        COALESCE(u.last_tier_reviewed_at, u.tier_updated_at)
    ) + INTERVAL '1 year') AS tier_cycle_expires_at,
    (
        u.last_delivered_order_at IS NULL
        OR u.last_delivered_order_at < CURRENT_TIMESTAMP - INTERVAL '1 year'
    ) AS is_inactive_over_1_year,
    next_mt.name AS next_tier_name,
    GREATEST(0, COALESCE(next_mt.min_spent - u.total_spent, 0)) AS amount_to_next_tier,
    GREATEST(0, COALESCE(next_mt.min_orders - u.completed_orders_count, 0)) AS orders_to_next_tier,
    COALESCE(uv_stat.available_vouchers_count, 0) AS available_vouchers_count
FROM users u
LEFT JOIN membership_tiers mt ON mt.tier_id = u.tier_id
LEFT JOIN membership_tiers next_mt ON next_mt.tier_level = mt.tier_level + 1
LEFT JOIN (
    SELECT
        uv.user_id,
        COUNT(*) AS available_vouchers_count
    FROM user_vouchers uv
    JOIN vouchers v ON v.voucher_id = uv.voucher_id
    WHERE uv.status = 'available'
      AND v.is_active = TRUE
      AND CURRENT_TIMESTAMP BETWEEN v.start_at AND v.end_at
      AND (v.usage_limit IS NULL OR v.used_count < v.usage_limit)
    GROUP BY uv.user_id
) uv_stat ON uv_stat.user_id = u.user_id
WHERE u.role = 'user';

-- View 4: Tổng hợp hành vi tương tác và lượt yêu thích hiện tại của từng sản phẩm
CREATE OR REPLACE VIEW v_product_engagement AS
SELECT
    p.product_id,
    p.name AS product_name,
    COALESCE(fav.active_favorite_count, 0) AS active_favorite_count,
    COALESCE(stat.view_count, 0) AS view_count,
    COALESCE(stat.add_to_cart_count, 0) AS add_to_cart_count,
    COALESCE(stat.purchase_count, 0) AS purchase_count,
    -- Điểm gợi ý tham khảo
    (
        COALESCE(stat.view_count, 0) * 1
        + COALESCE(fav.active_favorite_count, 0) * 3
        + COALESCE(stat.add_to_cart_count, 0) * 4
        + COALESCE(stat.purchase_count, 0) * 6
    ) AS popularity_score
FROM products p
LEFT JOIN (
    SELECT product_id, COUNT(*) AS active_favorite_count
    FROM product_favorites
    GROUP BY product_id
) fav ON fav.product_id = p.product_id
LEFT JOIN (
    SELECT
        product_id,
        COUNT(*) FILTER (WHERE interaction_type = 'view') AS view_count,
        COUNT(*) FILTER (WHERE interaction_type = 'add_to_cart') AS add_to_cart_count,
        COUNT(*) FILTER (WHERE interaction_type = 'purchase') AS purchase_count
    FROM user_product_interactions
    GROUP BY product_id
) stat ON stat.product_id = p.product_id;
