-- Chỉ xóa toàn bộ dữ liệu và reset ID về 1, giữ nguyên cấu trúc bảng/view/index
DO $$
DECLARE
    stmt TEXT;
BEGIN
    SELECT 'TRUNCATE TABLE ' || string_agg(format('%I.%I', schemaname, tablename), ', ') || ' RESTART IDENTITY CASCADE;'
    INTO stmt
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename NOT IN ('alembic_version', 'schema_migrations');

    IF stmt IS NOT NULL THEN
        EXECUTE stmt;
    END IF;
END $$;