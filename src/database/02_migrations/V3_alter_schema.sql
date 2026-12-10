-- Mở rộng luồng hoàn hàng và hoàn tiền
-- Thêm bảng password_reset_tokens.

BEGIN;

-- 1. Bổ sung thông tin vào return_requests
ALTER TABLE return_requests
    ADD COLUMN IF NOT EXISTS return_method VARCHAR(20)
        NOT NULL DEFAULT 'pickup',
    ADD COLUMN IF NOT EXISTS processing_status VARCHAR(30)
        NOT NULL DEFAULT 'not_started',
    ADD COLUMN IF NOT EXISTS decision_reason TEXT,
    ADD COLUMN IF NOT EXISTS decided_by INT
        REFERENCES users(user_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS decided_at TIMESTAMPTZ;

-- 2. Ràng buộc phương thức trả hàng và trạng thái xử lý hoàn hàng
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_return_requests_method'
    ) THEN
        ALTER TABLE return_requests
        ADD CONSTRAINT ck_return_requests_method
        CHECK (return_method = 'pickup');
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_return_requests_processing_status'
    ) THEN
        ALTER TABLE return_requests
        ADD CONSTRAINT ck_return_requests_processing_status
        CHECK (
            processing_status IN (
                'not_started',
                'awaiting_pickup',
                'picked_up',
                'received',
                'inspecting',
                'completed'
            )
        );
    END IF;
END $$;

-- 3. Các sản phẩm trong yêu cầu hoàn hàng
CREATE TABLE IF NOT EXISTS return_items (
    return_item_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    return_id INT NOT NULL
        REFERENCES return_requests(return_id) ON DELETE CASCADE,
    order_item_id BIGINT NOT NULL
        REFERENCES order_items(order_item_id) ON DELETE RESTRICT,
    quantity INT NOT NULL,
    unit_price NUMERIC(14, 0) NOT NULL,

    CONSTRAINT ck_return_items_quantity
        CHECK (quantity > 0),

    CONSTRAINT ck_return_items_unit_price
        CHECK (unit_price >= 0),

    CONSTRAINT uq_return_items_request_order_item
        UNIQUE (return_id, order_item_id)
);

-- 4. Ảnh minh chứng hoàn hàng
CREATE TABLE IF NOT EXISTS return_images (
    image_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    return_id INT NOT NULL
        REFERENCES return_requests(return_id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5. Lịch sử trạng thái yêu cầu hoàn hàng
CREATE TABLE IF NOT EXISTS return_status_history (
    history_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    return_id INT NOT NULL
        REFERENCES return_requests(return_id) ON DELETE CASCADE,
    status_type VARCHAR(20) NOT NULL,
    old_status VARCHAR(30),
    new_status VARCHAR(30) NOT NULL,
    changed_by INT
        REFERENCES users(user_id) ON DELETE SET NULL,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT ck_return_history_status_type
        CHECK (status_type IN ('decision', 'processing'))
);

-- 6. Giao dịch hoàn tiền thực tế
CREATE TABLE IF NOT EXISTS refunds (
    refund_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    return_id INT NOT NULL UNIQUE
        REFERENCES return_requests(return_id) ON DELETE RESTRICT,
    amount NUMERIC(14, 0) NOT NULL,
    method VARCHAR(30) NOT NULL,
    reference VARCHAR(100),
    note TEXT,
    refund_status VARCHAR(20) NOT NULL DEFAULT 'refunded',
    processed_by INT
        REFERENCES users(user_id) ON DELETE SET NULL,
    refunded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT ck_refunds_amount
        CHECK (amount > 0),

    CONSTRAINT ck_refunds_status
        CHECK (refund_status = 'refunded')
);

-- 7. Bảng lưu token đặt lại mật khẩu
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NULL
        REFERENCES users(user_id) ON DELETE CASCADE,
    email_hash VARCHAR(64) NOT NULL,
    token_hash VARCHAR(64) UNIQUE,
    expires_at TIMESTAMPTZ NULL,
    used_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Index hỗ trợ truy vấn
CREATE INDEX IF NOT EXISTS idx_return_items_order_item
    ON return_items(order_item_id);

CREATE INDEX IF NOT EXISTS idx_return_images_return_id
    ON return_images(return_id);

CREATE INDEX IF NOT EXISTS idx_return_history_return_id
    ON return_status_history(return_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_return_requests_order_id
    ON return_requests(order_id);

CREATE INDEX IF NOT EXISTS idx_return_requests_status
    ON return_requests(status, processing_status);

CREATE INDEX IF NOT EXISTS idx_refunds_return_id
    ON refunds(return_id);

CREATE INDEX IF NOT EXISTS ix_password_reset_email_created
    ON password_reset_tokens(email_hash, created_at);

COMMIT;
