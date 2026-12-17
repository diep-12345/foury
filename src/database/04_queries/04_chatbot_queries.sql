-- Các truy vấn dùng cho Chatbot tích hợp

-- Tra cứu sản phẩm còn hàng theo từ khóa, size, màu sắc và mức giá tối đa
-- Đầu vào mẫu: keyword = 'Áo', size = 'M', max_price = 400000
SELECT
    p.product_id,
    p.name AS product_name,
    c.name AS category_name,
    COALESCE(p.sale_price, p.base_price) AS effective_price,
    pv.size,
    pv.color,
    pv.stock_quantity
FROM products p
JOIN categories c ON c.category_id = p.category_id
JOIN product_variants pv ON pv.product_id = p.product_id
WHERE p.status = 'active'
  AND pv.stock_quantity > 0
  AND (:keyword IS NULL OR p.name ILIKE '%' || :keyword || '%')
  AND (:size IS NULL OR pv.size = :size)
  AND (:max_price IS NULL OR COALESCE(p.sale_price, p.base_price) <= :max_price)
ORDER BY effective_price ASC
LIMIT 5;


-- Tra cứu trạng thái đơn hàng của chính user đang đăng nhập (chặn rò rỉ dữ liệu người khác)
-- Đầu vào mẫu: user_id = 1, order_id = 10
SELECT
    o.order_id,
    o.status AS order_status,
    o.payment_method,
    o.payment_status,
    o.total_amount,
    o.created_at,
    o.updated_at
FROM orders o
WHERE o.user_id = :user_id
  AND (:order_id IS NULL OR o.order_id = :order_id)
ORDER BY o.created_at DESC
LIMIT 3;


-- Tra cứu các mã giảm giá đang còn hiệu lực để tư vấn khách hàng
SELECT
    code,
    discount_type,
    discount_value,
    min_order_amount,
    max_discount_amount,
    end_at
FROM vouchers
WHERE is_active = TRUE
  AND CURRENT_TIMESTAMP BETWEEN start_at AND end_at
  AND (usage_limit IS NULL OR used_count < usage_limit)
ORDER BY end_at ASC
LIMIT 5;
