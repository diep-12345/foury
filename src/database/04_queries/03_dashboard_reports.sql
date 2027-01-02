-- Thống kê hiển thị trên Giao diện Admin

-- Thống kê doanh thu, số đơn thành công, số đơn hủy,hoàn theo từng tháng
-- Đầu vào mẫu: report_year = 2026
SELECT
    EXTRACT(MONTH FROM o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::INT AS month_num,
    COUNT(*) AS total_orders,
    COUNT(*) FILTER (WHERE o.status = 'delivered') AS delivered_orders,
    COUNT(*) FILTER (WHERE o.status IN ('cancelled', 'returned')) AS failed_orders,
    COALESCE(SUM(o.total_amount) FILTER (WHERE o.status NOT IN ('cancelled', 'returned')), 0) AS net_revenue,
    COALESCE(SUM(o.discount_amount) FILTER (WHERE o.status NOT IN ('cancelled', 'returned')), 0) AS total_discount_given
FROM orders o
WHERE EXTRACT(YEAR FROM o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') = :report_year
GROUP BY month_num
ORDER BY month_num ASC;


-- Cơ cấu doanh thu và tỷ lệ tồn kho theo từng danh mục sản phẩm
SELECT
    c.category_id,
    c.name AS category_name,
    COUNT(DISTINCT p.product_id) AS total_products,
    COALESCE(SUM(pv_stock.total_stock), 0) AS remaining_stock,
    COALESCE(SUM(sales.sold_qty), 0) AS total_units_sold,
    COALESCE(SUM(sales.revenue), 0) AS category_revenue
FROM categories c
LEFT JOIN products p ON p.category_id = c.category_id AND p.status = 'active'
LEFT JOIN (
    SELECT product_id, SUM(stock_quantity) AS total_stock
    FROM product_variants
    GROUP BY product_id
) pv_stock ON pv_stock.product_id = p.product_id
LEFT JOIN (
    SELECT
        pv.product_id,
        SUM(oi.quantity) AS sold_qty,
        SUM(oi.quantity * oi.unit_price) AS revenue
    FROM order_items oi
    JOIN orders o ON o.order_id = oi.order_id
    JOIN product_variants pv ON pv.variant_id = oi.variant_id
    WHERE o.status NOT IN ('cancelled', 'returned')
    GROUP BY pv.product_id
) sales ON sales.product_id = p.product_id
GROUP BY c.category_id, c.name
ORDER BY category_revenue DESC;
