-- Hoàn tác toàn bộ thay đổi cấu trúc của V4_alter_schema.sql

BEGIN;

ALTER TABLE admin_logs
    DROP CONSTRAINT IF EXISTS ck_admin_logs_action,
    ALTER COLUMN old_data DROP DEFAULT,
    ALTER COLUMN new_data DROP DEFAULT;

COMMIT;
