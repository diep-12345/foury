-- Chuẩn hóa bảng admin_logs (CHECK constraint cho action, DEFAULT '{}' cho JSONB metadata)
BEGIN;

-- 1. Kiểm tra dữ liệu hiện có trong admin_logs trước khi gắn CHECK constraint
DO $$
DECLARE
    v_invalid_actions TEXT;
BEGIN
    SELECT string_agg(DISTINCT action, ', ')
    INTO v_invalid_actions
    FROM admin_logs
    WHERE action NOT IN (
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
    );

    IF v_invalid_actions IS NOT NULL THEN
        RAISE EXCEPTION 'admin_logs chứa action không hợp lệ: %. Vui lòng chuẩn hóa trước khi chạy V4.', v_invalid_actions;
    END IF;
END $$;

-- 2. Thêm CHECK constraint cho cột action 
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_admin_logs_action'
    ) THEN
        ALTER TABLE admin_logs
        ADD CONSTRAINT ck_admin_logs_action
        CHECK (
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
        );
    END IF;
END $$;

-- 3. Đặt DEFAULT cho các cột JSONB metadata (old_data, new_data) 
ALTER TABLE admin_logs
    ALTER COLUMN old_data SET DEFAULT '{}'::jsonb,
    ALTER COLUMN new_data SET DEFAULT '{}'::jsonb;

COMMIT;
