-- Các chỉ mục bổ sung cho Schema V3 (V3_alter_schema.sql)

-- Nhóm Returns và Refunds
CREATE INDEX IF NOT EXISTS idx_return_requests_order_id
    ON return_requests(order_id);

CREATE INDEX IF NOT EXISTS idx_return_requests_status
    ON return_requests(status, processing_status);

CREATE INDEX IF NOT EXISTS idx_return_items_order_item
    ON return_items(order_item_id);

CREATE INDEX IF NOT EXISTS idx_return_images_return_id
    ON return_images(return_id);

CREATE INDEX IF NOT EXISTS idx_return_history_return_id
    ON return_status_history(return_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_refunds_return_id
    ON refunds(return_id);

-- Tra cứu token đặt lại mật khẩu
CREATE INDEX IF NOT EXISTS ix_password_reset_email_created
    ON password_reset_tokens(email_hash, created_at);
