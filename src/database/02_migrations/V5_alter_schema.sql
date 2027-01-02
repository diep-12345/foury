-- Chuẩn hóa NOT NULL cho cột trạng thái, bổ sung action UPDATE_USER_ROLE,
-- tạo bảng schema_migrations và bỏ trigger xét hạng cũ để Backend quản lý thống nhất theo năm dương lịch.

BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(20) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Backfill dữ liệu NULL trước khi siết NOT NULL
UPDATE reviews SET status = 'visible' WHERE status IS NULL;
UPDATE blogs SET status = 'published' WHERE status IS NULL;
UPDATE return_requests SET status = 'pending' WHERE status IS NULL;
UPDATE return_requests SET refund_status = 'not_refunded' WHERE refund_status IS NULL;

ALTER TABLE reviews
    ALTER COLUMN status SET NOT NULL;

ALTER TABLE blogs
    ALTER COLUMN status SET NOT NULL;

ALTER TABLE return_requests
    ALTER COLUMN status SET NOT NULL,
    ALTER COLUMN refund_status SET NOT NULL;

-- Thêm phép ghi log khi admin thay đổi vai trò người dùng
ALTER TABLE admin_logs DROP CONSTRAINT ck_admin_logs_action;
ALTER TABLE admin_logs ADD CONSTRAINT ck_admin_logs_action CHECK (
    action IN (
        'CREATE_PRODUCT',
        'UPDATE_PRODUCT',
        'DELETE_PRODUCT',
        'UPDATE_PRODUCT_PRICE',
        'UPDATE_STOCK',
        'CREATE_CATEGORY',
        'UPDATE_CATEGORY',
        'UPDATE_ORDER_STATUS',
        'CANCEL_ORDER',
        'LOCK_USER',
        'UNLOCK_USER',
        'CREATE_VOUCHER',
        'UPDATE_VOUCHER',
        'HIDE_REVIEW',
        'SHOW_REVIEW',
        'APPROVE_RETURN',
        'REJECT_RETURN',
        'PROCESS_REFUND',
        'HIDE_BLOG',
        'SHOW_BLOG',
        'HIDE_COMMENT',
        'SHOW_COMMENT',
        'UPDATE_USER_ROLE'
    )
);

DROP TRIGGER IF EXISTS trg_orders_update_user_tier ON orders;

-- Bổ sung các cột theo dõi đăng nhập sai và tạm khóa đăng nhập
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS failed_login_attempts INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS login_locked_until TIMESTAMPTZ;

ALTER TABLE users
    DROP CONSTRAINT IF EXISTS ck_users_failed_login_attempts;

ALTER TABLE users
    ADD CONSTRAINT ck_users_failed_login_attempts
    CHECK (failed_login_attempts >= 0);

INSERT INTO schema_migrations (version)
VALUES ('V5')
ON CONFLICT DO NOTHING;

COMMIT;
