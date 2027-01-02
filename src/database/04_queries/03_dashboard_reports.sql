-- Ánh xạ GET /api/admin/dashboard
-- Nguồn: routers/admin.get_admin_dashboard_api
--        -> services/admin_service.get_admin_dashboard
--        -> repositories/admin_dashboard_repository.get_admin_dashboard


-- total_orders_count
SELECT COUNT(order_id) FROM orders;

-- pending_orders_count
SELECT COUNT(order_id) FROM orders WHERE status = 'pending';

-- total_products_count
SELECT COUNT(product_id) FROM products;

-- active_products_count
SELECT COUNT(product_id) FROM products WHERE status = 'active';

-- inactive_products_count được service tính: total_products_count - active_products_count.

-- total_users_count
SELECT COUNT(user_id) FROM users;

-- customer_count
SELECT COUNT(user_id) FROM users WHERE role = 'user';

-- admin_count
SELECT COUNT(user_id) FROM users WHERE role = 'admin';

-- vip_users_count
SELECT COUNT(u.user_id)
FROM users u
JOIN membership_tiers mt ON mt.tier_id = u.tier_id
WHERE mt.tier_level >= 3;

-- pending_returns_count
SELECT COUNT(return_id) FROM return_requests WHERE status = 'pending';

-- pending_blogs_count (blog ẩn cần xử lý)
SELECT COUNT(blog_id) FROM blogs WHERE status = 'hidden';

-- low_stock_count
SELECT COUNT(variant_id)
FROM product_variants
WHERE stock_quantity <= 5;

-- low_stock_products (tối đa 10 dòng)
SELECT
    p.name AS product_name,
    pv.size || ' - ' || pv.color AS variant_info,
    pv.stock_quantity
FROM product_variants pv
JOIN products p ON p.product_id = pv.product_id
WHERE pv.stock_quantity <= 5
ORDER BY pv.stock_quantity ASC
LIMIT 10;

-- orders_by_status
SELECT status, COUNT(order_id) AS count
FROM orders
GROUP BY status
ORDER BY status;
