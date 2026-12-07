-- Kiểm tra toàn vẹn quan hệ liên bảng và logic nghiệp vụ (Schema V1)


-- 1. Kiểm tra tính duy nhất của địa chỉ mặc định (mỗi user tối đa 1 địa chỉ mặc định)
SELECT user_id, COUNT(*) AS default_address_count
FROM user_addresses
WHERE is_default = TRUE
GROUP BY user_id
HAVING COUNT(*) > 1;

-- 2. Kiểm tra tính duy nhất của ảnh chính sản phẩm (mỗi product tối đa 1 ảnh primary)
SELECT product_id, COUNT(*) AS primary_image_count
FROM product_images
WHERE is_primary = TRUE
GROUP BY product_id
HAVING COUNT(*) > 1;

-- 3. Kiểm tra lệch pha trạng thái sản phẩm và tổng tồn kho biến thể
SELECT 
    p.product_id,
    p.name,
    p.status,
    COALESCE(SUM(pv.stock_quantity), 0) AS total_stock
FROM products p
LEFT JOIN product_variants pv ON p.product_id = pv.product_id
GROUP BY p.product_id, p.name, p.status
HAVING (p.status = 'out_of_stock' AND COALESCE(SUM(pv.stock_quantity), 0) > 0)
    OR (p.status = 'active' AND COALESCE(SUM(pv.stock_quantity), 0) = 0);

-- 4. Kiểm tra sai lệch tổng tiền đơn hàng 
SELECT 
    o.order_id,
    o.total_amount AS recorded_total,
    COALESCE(SUM(oi.quantity * oi.unit_price), 0) + COALESCE(o.shipping_fee, 0) AS calculated_total
FROM orders o
LEFT JOIN order_items oi ON o.order_id = oi.order_id
GROUP BY o.order_id, o.total_amount, o.shipping_fee
HAVING o.total_amount <> (COALESCE(SUM(oi.quantity * oi.unit_price), 0) + COALESCE(o.shipping_fee, 0));

-- 5. Kiểm tra đơn hàng rỗng (có order nhưng không có order_items)
SELECT o.order_id, o.user_id, o.status, o.created_at
FROM orders o
LEFT JOIN order_items oi ON o.order_id = oi.order_id
WHERE oi.order_item_id IS NULL;

-- 6. Kiểm tra tính hợp lệ của đánh giá (reviews):
--    - Đúng chủ đơn hàng
--    - Đúng sản phẩm đã mua 
--    - Đơn hàng phải ở trạng thái đã giao
SELECT 
    r.review_id,
    r.user_id AS review_user,
    o.user_id AS order_user,
    r.product_id AS review_product,
    pv.product_id AS actual_product,
    o.status AS order_status
FROM reviews r
JOIN order_items oi ON r.order_item_id = oi.order_item_id
JOIN orders o ON oi.order_id = o.order_id
LEFT JOIN product_variants pv ON oi.variant_id = pv.variant_id
WHERE r.user_id <> o.user_id
   OR (pv.product_id IS NOT NULL AND r.product_id <> pv.product_id)
   OR o.status <> 'delivered';

-- 7. Kiểm tra đánh giá trùng lặp trên cùng 1 mục đơn hàng (order_item_id)
SELECT order_item_id, COUNT(*) AS duplicate_reviews
FROM reviews
GROUP BY order_item_id
HAVING COUNT(*) > 1;

-- 8. Kiểm tra yêu cầu hoàn hàng (return_requests) bất hợp lệ hoặc bị trùng đơn
SELECT 
    rr.return_id,
    rr.order_id,
    o.status AS order_status,
    rr.status AS return_status,
    rr.refund_status
FROM return_requests rr
JOIN orders o ON rr.order_id = o.order_id
WHERE o.status IN ('pending', 'confirmed', 'cancelled')
   OR (rr.refund_status = 'refunded' AND rr.status <> 'approved');

SELECT order_id, COUNT(*) AS return_request_count
FROM return_requests
GROUP BY order_id
HAVING COUNT(*) > 1;

-- 9. Kiểm tra bình luận con (reply) trỏ nhầm sang bài blog khác
SELECT 
    child.comment_id AS child_id,
    child.blog_id AS child_blog_id,
    parent.comment_id AS parent_id,
    parent.blog_id AS parent_blog_id
FROM blog_comments child
JOIN blog_comments parent ON child.parent_id = parent.comment_id
WHERE child.blog_id <> parent.blog_id;

-- 10. Kiểm tra mốc thời gian nghịch lý (bản ghi con tạo trước bản ghi cha)
SELECT 'order_before_user' AS issue, o.order_id AS id
FROM orders o JOIN users u ON o.user_id = u.user_id
WHERE o.created_at < u.created_at
UNION ALL
SELECT 'review_before_order' AS issue, r.review_id AS id
FROM reviews r
JOIN order_items oi ON r.order_item_id = oi.order_item_id
JOIN orders o ON oi.order_id = o.order_id
WHERE r.created_at < o.created_at
UNION ALL
SELECT 'chat_msg_before_session' AS issue, cm.message_id AS id
FROM chat_messages cm
JOIN chat_sessions cs ON cm.session_id = cs.session_id
WHERE cm.created_at < cs.started_at;