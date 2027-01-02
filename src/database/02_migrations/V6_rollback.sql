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

