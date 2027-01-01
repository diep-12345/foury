-- Dữ liệu đã giao theo từng dòng hàng, trừ số lượng trả đã duyệt và xử lý xong.
CREATE OR REPLACE VIEW v_order_item_sales AS
WITH delivered AS (
    SELECT
        order_id,
        MIN(created_at) AS delivered_at
    FROM order_status_history
    WHERE new_status = 'delivered'
    GROUP BY order_id
),
returned AS (
    SELECT
        ri.order_item_id,
        SUM(ri.quantity) AS returned_quantity
    FROM return_items ri
    JOIN return_requests rr ON rr.return_id = ri.return_id
    WHERE rr.status = 'approved'
      AND rr.processing_status = 'completed'
    GROUP BY ri.order_item_id
)
SELECT
    oi.order_item_id,
    o.order_id,
    o.user_id,
    d.delivered_at,
    o.created_at AS order_created_at,
    p.product_id,
    COALESCE(p.name, oi.product_name) AS product_name,
    c.category_id,
    c.name AS category_name,
    oi.quantity,
    oi.unit_price,
    oi.quantity * oi.unit_price AS gross_revenue,
    oi.discount_amount,
    (
        oi.quantity * oi.unit_price
        - oi.discount_amount
        - div(
            (oi.quantity * oi.unit_price - oi.discount_amount)
                * LEAST(oi.quantity, COALESCE(r.returned_quantity, 0)),
            oi.quantity
        )
    ) AS net_revenue,
    pi.image_url AS thumbnail_url,
    LEAST(oi.quantity, COALESCE(r.returned_quantity, 0)) AS returned_quantity,
    oi.quantity - LEAST(oi.quantity, COALESCE(r.returned_quantity, 0)) AS net_quantity
FROM order_items oi
JOIN orders o ON o.order_id = oi.order_id
JOIN delivered d ON d.order_id = o.order_id
LEFT JOIN product_variants pv ON pv.variant_id = oi.variant_id
LEFT JOIN products p ON p.product_id = pv.product_id
LEFT JOIN categories c ON c.category_id = p.category_id
LEFT JOIN product_images pi
    ON pi.product_id = p.product_id
   AND pi.is_primary = TRUE
LEFT JOIN returned r ON r.order_item_id = oi.order_item_id;
