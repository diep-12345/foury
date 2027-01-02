-- V6: Cho phép hoàn hàng nhiều đợt trên cùng 1 đơn hàng
-- và phân bổ tiền voucher vào từng dòng order_items.

BEGIN;

-- 1. Cho phép một đơn có nhiều yêu cầu hoàn (hoàn từng phần)
ALTER TABLE return_requests
    DROP CONSTRAINT IF EXISTS uq_return_requests_order_id;

-- 2. Lưu phần giảm giá của từng dòng hàng
ALTER TABLE order_items
    ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(14, 0) NOT NULL DEFAULT 0;

WITH base AS (
    SELECT
        oi.order_item_id,
        oi.order_id,
        o.discount_amount AS d,
        oi.unit_price * oi.quantity AS line,
        SUM(oi.unit_price * oi.quantity) OVER (PARTITION BY oi.order_id) AS sub
    FROM order_items oi
    JOIN orders o ON o.order_id = oi.order_id
),
part AS (
    SELECT
        base.*,
        div(d * line, sub) AS share,
        mod(d * line, sub) AS rem
    FROM base
    WHERE sub > 0
),
ranked AS (
    SELECT
        part.*,
        row_number() OVER (PARTITION BY order_id ORDER BY rem DESC, order_item_id) AS rn,
        d - SUM(share) OVER (PARTITION BY order_id) AS leftover
    FROM part
)
UPDATE order_items oi
SET discount_amount = r.share + CASE WHEN r.rn <= r.leftover THEN 1 ELSE 0 END
FROM ranked r
WHERE r.order_item_id = oi.order_item_id;

ALTER TABLE order_items
    DROP CONSTRAINT IF EXISTS ck_order_items_discount;
ALTER TABLE order_items
    ADD CONSTRAINT ck_order_items_discount
    CHECK (discount_amount >= 0 AND discount_amount <= unit_price * quantity);

-- 3. Cho phép ghi nhận đơn đã hoàn một phần tiền
ALTER TABLE orders
    DROP CONSTRAINT IF EXISTS orders_payment_status_check,
    DROP CONSTRAINT IF EXISTS ck_orders_payment_status;
ALTER TABLE orders
    ADD CONSTRAINT ck_orders_payment_status
    CHECK (
        payment_status IN (
            'unpaid',
            'paid',
            'partially_refunded',
            'refunded'
        )
    );

-- 4. Cho phép ghi nhận yêu cầu đã xử lý nhưng không phát sinh tiền hoàn
ALTER TABLE refunds
    DROP CONSTRAINT IF EXISTS ck_refunds_amount;
ALTER TABLE refunds
    ADD CONSTRAINT ck_refunds_amount CHECK (amount >= 0);

-- Đồng bộ trạng thái thanh toán với các lần hoàn tiền đã có trước V6
WITH order_refunds AS (
    SELECT
        rr.order_id,
        SUM(rf.amount) AS refunded_amount,
        COUNT(*) AS refund_count
    FROM refunds rf
    JOIN return_requests rr ON rr.return_id = rf.return_id
    GROUP BY rr.order_id
)
UPDATE orders o
SET payment_status = CASE
    WHEN order_refunds.refund_count > 0
         AND order_refunds.refunded_amount >= o.total_amount
        THEN 'refunded'
    WHEN order_refunds.refunded_amount > 0
        THEN 'partially_refunded'
    ELSE o.payment_status
END
FROM order_refunds
WHERE order_refunds.order_id = o.order_id;

INSERT INTO schema_migrations (version)
VALUES ('V6')
ON CONFLICT DO NOTHING;

COMMIT;
