-- Hoàn tác toàn bộ thay đổi cấu trúc admin_log

BEGIN;

ALTER TABLE admin_logs
    DROP CONSTRAINT IF EXISTS ck_admin_logs_action,
    ALTER COLUMN old_data DROP DEFAULT,
    ALTER COLUMN new_data DROP DEFAULT;


-- Hoàn tác toàn bộ thay đổi cấu trúc của cơ chế nâng hạng khách hàng (Đồng -> Bạc -> Vàng -> Kim cương)

-- 1. Xóa triggers và functions
DROP TRIGGER IF EXISTS trg_orders_update_user_tier ON orders;
DROP TRIGGER IF EXISTS trg_users_grant_bronze_vouchers ON users;
DROP TRIGGER IF EXISTS trg_users_default_tier ON users;

DROP FUNCTION IF EXISTS fn_trg_orders_update_user_tier();
DROP FUNCTION IF EXISTS fn_process_yearly_tier_downgrade(TIMESTAMPTZ);
DROP FUNCTION IF EXISTS fn_recalculate_user_tier(INT, TIMESTAMPTZ);
DROP FUNCTION IF EXISTS fn_recalculate_user_tier(INT);
DROP FUNCTION IF EXISTS fn_trg_user_grant_vouchers();
DROP FUNCTION IF EXISTS fn_grant_vouchers_for_user(INT);
DROP FUNCTION IF EXISTS fn_set_default_user_tier();

-- 2. Xóa bảng ví voucher của khách hàng
DROP TABLE IF EXISTS user_vouchers;

-- 3. Xóa ràng buộc và cột mới trên orders, vouchers, users
ALTER TABLE orders
    DROP CONSTRAINT IF EXISTS ck_orders_total_covers_shipping;

ALTER TABLE vouchers
    DROP CONSTRAINT IF EXISTS ck_vouchers_fixed_min_order,
    DROP CONSTRAINT IF EXISTS ck_vouchers_percent_max,
    DROP COLUMN IF EXISTS per_user_limit,
    DROP COLUMN IF EXISTS description,
    DROP COLUMN IF EXISTS title,
    DROP COLUMN IF EXISTS min_tier_id;

ALTER TABLE users
    DROP COLUMN IF EXISTS last_delivered_order_at,
    DROP COLUMN IF EXISTS tier_updated_at,
    DROP COLUMN IF EXISTS completed_orders_count,
    DROP COLUMN IF EXISTS total_spent,
    DROP COLUMN IF EXISTS tier_id,
    DROP COLUMN IF EXISTS last_tier_reviewed_at;

-- 4. Xóa bảng hạng thành viên
DROP TABLE IF EXISTS membership_tiers;

-- 5. Xóa bảng yêu thích và lịch sử tương tác sản phẩm
DROP TABLE IF EXISTS user_product_interactions;
DROP TABLE IF EXISTS product_favorites;

-- 6. Xóa cột image_url trong bảng order_items
ALTER TABLE order_items
    DROP COLUMN IF EXISTS image_url;
COMMIT;

