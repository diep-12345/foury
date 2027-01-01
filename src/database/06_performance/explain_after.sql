-- Chạy sau explain_before.sql trên cùng database test/dev và cùng dữ liệu.
-- Các index dưới đây cũng được khai báo trong 05_indexes_v1/v2/v3/v6.
CREATE INDEX IF NOT EXISTS idx_order_items_order_id
    ON order_items(order_id);

CREATE INDEX IF NOT EXISTS idx_order_status_history_delivered
    ON order_status_history(order_id, created_at ASC)
    WHERE new_status = 'delivered';

CREATE INDEX IF NOT EXISTS idx_return_requests_status
    ON return_requests(status, processing_status);

CREATE INDEX IF NOT EXISTS idx_return_requests_status_created
    ON return_requests(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_return_requests_order_id
    ON return_requests(order_id);

CREATE INDEX IF NOT EXISTS idx_return_items_order_item
    ON return_items(order_item_id);

ANALYZE order_items;
ANALYZE order_status_history;
ANALYZE return_requests;
ANALYZE return_items;
ANALYZE refunds;
ANALYZE orders;

-- GET /api/admin/reports/top-products, không lọc ngày, top = 3.
EXPLAIN (ANALYZE, BUFFERS)
WITH sales AS (
    SELECT
        category_id,
        category_name,
        product_id,
        product_name,
        thumbnail_url,
        SUM(net_quantity) AS total_sold,
        SUM(net_revenue) AS net_revenue
    FROM v_order_item_sales
    WHERE category_id IS NOT NULL
      AND product_id IS NOT NULL
      AND net_quantity > 0
    GROUP BY category_id, category_name, product_id, product_name, thumbnail_url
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
SELECT *
FROM ranked
WHERE rank_in_category <= 3
ORDER BY category_id, rank_in_category, product_id;

-- GET /api/admin/reports/revenue, không lọc ngày.
EXPLAIN (ANALYZE, BUFFERS)
WITH delivered AS (
    SELECT order_id, MIN(created_at) AS delivered_at
    FROM order_status_history
    WHERE new_status = 'delivered'
    GROUP BY order_id
),
refunded AS (
    SELECT rr.order_id, SUM(rf.amount) AS refunded_amount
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
    GROUP BY 1
)
SELECT
    order_date,
    total_orders,
    daily_amount,
    SUM(daily_amount) OVER (ORDER BY order_date) AS cumulative_revenue
FROM daily
ORDER BY order_date;
