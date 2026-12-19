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
