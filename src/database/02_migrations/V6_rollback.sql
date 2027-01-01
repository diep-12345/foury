-- Hoàn tác V6
-- Chỉ chạy khi chưa có hoàn nhiều đợt, hoàn 0 đồng hoặc hoàn một phần.


BEGIN;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM return_requests
        GROUP BY order_id
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION
            'Cannot rollback V6 while an order has multiple return requests';
    END IF;

    IF EXISTS (SELECT 1 FROM refunds WHERE amount = 0) THEN
        RAISE EXCEPTION
            'Cannot rollback V6 while zero-amount refund records exist';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM orders
        WHERE payment_status = 'partially_refunded'
    ) THEN
        RAISE EXCEPTION
            'Cannot rollback V6 while partially refunded orders exist';
    END IF;
END $$;

DROP INDEX IF EXISTS idx_return_requests_order_id;

ALTER TABLE orders
    DROP CONSTRAINT IF EXISTS ck_orders_payment_status;
ALTER TABLE orders
    ADD CONSTRAINT orders_payment_status_check
    CHECK (payment_status IN ('unpaid', 'paid', 'refunded'));

ALTER TABLE refunds
    DROP CONSTRAINT IF EXISTS ck_refunds_amount;
ALTER TABLE refunds
    ADD CONSTRAINT ck_refunds_amount CHECK (amount > 0);

ALTER TABLE order_items
    DROP CONSTRAINT IF EXISTS ck_order_items_discount,
    DROP COLUMN IF EXISTS discount_amount;

ALTER TABLE return_requests
    ADD CONSTRAINT uq_return_requests_order_id UNIQUE (order_id);

DELETE FROM schema_migrations WHERE version = 'V6';

COMMIT;

select 

SELECT
    o.order_id,
    r.return_id,
    o.user_id,
    oi.product_name,
    oi.variant_info,
    ri.quantity AS so_luong_tra,
    ri.unit_price AS don_gia_tra,
    (ri.quantity * ri.unit_price) AS tien_hang_tra,
    rf.amount AS tien_thuc_hoan,
    r.status AS trang_thai_duyet,
    r.processing_status,
    r.refund_status,
    r.created_at AS ngay_yeu_cau,
    rf.refunded_at AS ngay_hoan_tien
FROM return_requests r
JOIN orders o ON o.order_id = r.order_id
JOIN return_items ri ON ri.return_id = r.return_id
JOIN order_items oi ON oi.order_item_id = ri.order_item_id
LEFT JOIN refunds rf ON rf.return_id = r.return_id
ORDER BY r.return_id DESC, ri.return_item_id ASC;

