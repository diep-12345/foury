-- Hoàn tác toàn bộ thay đổi cấu trúc của V3_alter_schema.sql

BEGIN;

-- 1. Xóa index và bảng password_reset_tokens
DROP INDEX IF EXISTS ix_password_reset_email_created;
DROP TABLE IF EXISTS password_reset_tokens;

-- 2. Xóa các index của nhóm Returns & Refunds
DROP INDEX IF EXISTS idx_refunds_return_id;
DROP INDEX IF EXISTS idx_return_requests_status;
DROP INDEX IF EXISTS idx_return_requests_order_id;
DROP INDEX IF EXISTS idx_return_history_return_id;
DROP INDEX IF EXISTS idx_return_images_return_id;
DROP INDEX IF EXISTS idx_return_items_order_item;

-- 3. Xóa các bảng mới theo đúng thứ tự phụ thuộc khóa ngoại
DROP TABLE IF EXISTS refunds;
DROP TABLE IF EXISTS return_status_history;
DROP TABLE IF EXISTS return_images;
DROP TABLE IF EXISTS return_items;

-- 4. Hoàn tác các ràng buộc và cột đã thêm vào return_requests
ALTER TABLE return_requests
    DROP CONSTRAINT IF EXISTS ck_return_requests_processing_status,
    DROP CONSTRAINT IF EXISTS ck_return_requests_method,
    DROP COLUMN IF EXISTS decided_at,
    DROP COLUMN IF EXISTS decided_by,
    DROP COLUMN IF EXISTS decision_reason,
    DROP COLUMN IF EXISTS processing_status,
    DROP COLUMN IF EXISTS return_method;

COMMIT;
