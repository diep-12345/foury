-- Hoàn tác V5

BEGIN;

ALTER TABLE reviews
    ALTER COLUMN status DROP NOT NULL;

ALTER TABLE blogs
    ALTER COLUMN status DROP NOT NULL;

ALTER TABLE return_requests
    ALTER COLUMN status DROP NOT NULL,
    ALTER COLUMN refund_status DROP NOT NULL;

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
        'SHOW_COMMENT'
    )
) NOT VALID;

DROP TRIGGER IF EXISTS trg_orders_update_user_tier ON orders;
CREATE TRIGGER trg_orders_update_user_tier
    AFTER INSERT OR UPDATE OF status, total_amount OR DELETE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION fn_trg_orders_update_user_tier();

ALTER TABLE users
    DROP CONSTRAINT IF EXISTS ck_users_failed_login_attempts;

ALTER TABLE users
    DROP COLUMN IF EXISTS login_locked_until,
    DROP COLUMN IF EXISTS failed_login_attempts;

DELETE FROM schema_migrations WHERE version = 'V5';

COMMIT;
