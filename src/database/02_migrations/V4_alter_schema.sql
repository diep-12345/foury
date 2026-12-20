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


-- Cơ chế nâng hạng khách hàng (Đồng -> Bạc -> Vàng -> Kim cương)

-- 1. Tạo bảng hạng thành viên (membership_tiers)
CREATE TABLE IF NOT EXISTS membership_tiers (
    tier_id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE
        CHECK (code IN ('bronze', 'silver', 'gold', 'diamond')),
    name VARCHAR(50) NOT NULL UNIQUE,
    tier_level SMALLINT NOT NULL UNIQUE
        CHECK (tier_level BETWEEN 1 AND 4),
    min_spent NUMERIC(14, 0) NOT NULL DEFAULT 0
        CHECK (min_spent >= 0),
    min_orders INT NOT NULL DEFAULT 0
        CHECK (min_orders >= 0),
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Nạp sẵn 4 hạng thành viên chuẩn
INSERT INTO membership_tiers (code, name, tier_level, min_spent, min_orders, description)
VALUES
    ('bronze',  'Đồng',      1, 0,        0,  'Hạng mặc định khi đăng ký tài khoản'),
    ('silver',  'Bạc',       2, 2000000,  2,  'Tích lũy từ 2.000.000đ và tối thiểu 2 đơn giao thành công'),
    ('gold',    'Vàng',      3, 5000000,  5,  'Tích lũy từ 5.000.000đ và tối thiểu 5 đơn giao thành công'),
    ('diamond', 'Kim cương', 4, 10000000, 10, 'Tích lũy từ 10.000.000đ và tối thiểu 10 đơn giao thành công')
ON CONFLICT (code) DO NOTHING;

-- 2. Mở rộng bảng users để lưu hạng hiện tại và chỉ số tích lũy
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS tier_id INT REFERENCES membership_tiers(tier_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS total_spent NUMERIC(14, 0) NOT NULL DEFAULT 0 CHECK (total_spent >= 0),
    ADD COLUMN IF NOT EXISTS completed_orders_count INT NOT NULL DEFAULT 0 CHECK (completed_orders_count >= 0);

-- 3. Mở rộng bảng vouchers: gắn hạng tối thiểu, mô tả, giới hạn mỗi user và ràng buộc giá
ALTER TABLE vouchers
    ADD COLUMN IF NOT EXISTS min_tier_id INT REFERENCES membership_tiers(tier_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS title VARCHAR(150),
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS per_user_limit INT NOT NULL DEFAULT 1 CHECK (per_user_limit > 0);

-- Gán hạng mặc định 'Đồng' cho các voucher đã có trước khi chạy V5
UPDATE vouchers
SET min_tier_id = (SELECT tier_id FROM membership_tiers WHERE code = 'bronze' LIMIT 1)
WHERE min_tier_id IS NULL;

-- Ràng buộc giá cho vouchers:
-- - Voucher phần trăm không vượt quá 100%
-- - Voucher giảm thẳng (fixed) phải có giá trị đơn tối thiểu >= mức giảm (tránh đơn 0đ)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ck_vouchers_percent_max'
    ) THEN
        ALTER TABLE vouchers
        ADD CONSTRAINT ck_vouchers_percent_max
        CHECK (discount_type <> 'percent' OR discount_value <= 100);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ck_vouchers_fixed_min_order'
    ) THEN
        ALTER TABLE vouchers
        ADD CONSTRAINT ck_vouchers_fixed_min_order
        CHECK (discount_type <> 'fixed' OR min_order_amount >= discount_value);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ck_orders_total_covers_shipping'
    ) THEN
        ALTER TABLE orders
        ADD CONSTRAINT ck_orders_total_covers_shipping
        CHECK (total_amount >= COALESCE(shipping_fee, 0));
    END IF;
END $$;

-- 4. Tạo bảng ví voucher của khách hàng (user_vouchers)
CREATE TABLE IF NOT EXISTS user_vouchers (
    user_voucher_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    voucher_id INT NOT NULL REFERENCES vouchers(voucher_id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'available'
        CHECK (status IN ('available', 'used', 'expired')),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    used_at TIMESTAMPTZ,
    order_id INT REFERENCES orders(order_id) ON DELETE SET NULL,
    CONSTRAINT uq_user_vouchers_user_voucher UNIQUE (user_id, voucher_id),
    CONSTRAINT ck_user_vouchers_used_consistency CHECK (
        (status = 'used' AND used_at IS NOT NULL)
        OR (status <> 'used' AND used_at IS NULL)
    )
);

-- 5. Hàm và trigger tự động gán hạng mặc định + cấp voucher theo hạng
CREATE OR REPLACE FUNCTION fn_set_default_user_tier()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.tier_id IS NULL THEN
        SELECT tier_id INTO NEW.tier_id
        FROM membership_tiers
        WHERE code = 'bronze'
        LIMIT 1;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_default_tier ON users;
CREATE TRIGGER trg_users_default_tier
    BEFORE INSERT ON users
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_default_user_tier();

CREATE OR REPLACE FUNCTION fn_grant_vouchers_for_user(p_user_id INT)
RETURNS VOID AS $$
DECLARE
    v_user_level SMALLINT;
BEGIN
    SELECT COALESCE(mt.tier_level, 1)
    INTO v_user_level
    FROM users u
    LEFT JOIN membership_tiers mt ON mt.tier_id = u.tier_id
    WHERE u.user_id = p_user_id AND u.role = 'user';

    IF NOT FOUND THEN
        RETURN;
    END IF;

    INSERT INTO user_vouchers (user_id, voucher_id, status, assigned_at)
    SELECT
        p_user_id,
        v.voucher_id,
        'available',
        CURRENT_TIMESTAMP
    FROM vouchers v
    LEFT JOIN membership_tiers req_mt ON req_mt.tier_id = v.min_tier_id
    WHERE v.is_active = TRUE
      AND v.end_at > CURRENT_TIMESTAMP
      AND (v.usage_limit IS NULL OR v.used_count < v.usage_limit)
      AND COALESCE(req_mt.tier_level, 1) <= v_user_level
    ON CONFLICT (user_id, voucher_id) DO NOTHING;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_trg_user_grant_vouchers()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.role = 'user' THEN
        PERFORM fn_grant_vouchers_for_user(NEW.user_id);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_grant_bronze_vouchers ON users;
CREATE TRIGGER trg_users_grant_bronze_vouchers
    AFTER INSERT ON users
    FOR EACH ROW
    EXECUTE FUNCTION fn_trg_user_grant_vouchers();

CREATE OR REPLACE FUNCTION fn_recalculate_user_tier(p_user_id INT)
RETURNS VOID AS $$
DECLARE
    v_total_spent NUMERIC(14, 0);
    v_completed_orders INT;
    v_new_tier_id INT;
BEGIN
    SELECT
        COALESCE(SUM(total_amount), 0),
        COUNT(*)::INT
    INTO v_total_spent, v_completed_orders
    FROM orders
    WHERE user_id = p_user_id
      AND status = 'delivered';

    SELECT tier_id
    INTO v_new_tier_id
    FROM membership_tiers
    WHERE min_spent <= v_total_spent
      AND min_orders <= v_completed_orders
    ORDER BY tier_level DESC
    LIMIT 1;

    UPDATE users
    SET
        total_spent = v_total_spent,
        completed_orders_count = v_completed_orders,
        tier_id = COALESCE(v_new_tier_id, tier_id),
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = p_user_id;

    PERFORM fn_grant_vouchers_for_user(p_user_id);
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_trg_orders_update_user_tier()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.status = 'delivered' THEN
            PERFORM fn_recalculate_user_tier(NEW.user_id);
        END IF;
    ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.status = 'delivered' OR OLD.status = 'delivered' THEN
            PERFORM fn_recalculate_user_tier(NEW.user_id);
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_orders_update_user_tier ON orders;
CREATE TRIGGER trg_orders_update_user_tier
    AFTER INSERT OR UPDATE OF status, total_amount ON orders
    FOR EACH ROW
    EXECUTE FUNCTION fn_trg_orders_update_user_tier();

-- 6. Đồng bộ lại hạng và ví voucher cho dữ liệu hiện có
WITH user_stats AS (
    SELECT
        u.user_id,
        COALESCE(SUM(o.total_amount) FILTER (WHERE o.status = 'delivered'), 0) AS spent,
        COUNT(o.order_id) FILTER (WHERE o.status = 'delivered')::INT AS cnt
    FROM users u
    LEFT JOIN orders o ON o.user_id = u.user_id
    GROUP BY u.user_id
)
UPDATE users u
SET
    total_spent = us.spent,
    completed_orders_count = us.cnt,
    tier_id = (
        SELECT mt.tier_id
        FROM membership_tiers mt
        WHERE mt.min_spent <= us.spent
          AND mt.min_orders <= us.cnt
        ORDER BY mt.tier_level DESC
        LIMIT 1
    )
FROM user_stats us
WHERE u.user_id = us.user_id;

-- Cấp voucher theo hạng cho các user hiện có
INSERT INTO user_vouchers (user_id, voucher_id, status, assigned_at)
SELECT
    u.user_id,
    v.voucher_id,
    'available',
    CURRENT_TIMESTAMP
FROM users u
JOIN membership_tiers u_mt ON u_mt.tier_id = u.tier_id
JOIN vouchers v ON v.is_active = TRUE AND v.end_at > CURRENT_TIMESTAMP
LEFT JOIN membership_tiers v_mt ON v_mt.tier_id = v.min_tier_id
WHERE u.role = 'user'
  AND COALESCE(v_mt.tier_level, 1) <= u_mt.tier_level
ON CONFLICT (user_id, voucher_id) DO NOTHING;

-- Đánh dấu các voucher đã từng được dùng trong đơn hàng trước đó
INSERT INTO user_vouchers (user_id, voucher_id, status, assigned_at, used_at, order_id)
SELECT DISTINCT ON (o.user_id, o.voucher_id)
    o.user_id,
    o.voucher_id,
    'used',
    o.created_at,
    o.created_at,
    o.order_id
FROM orders o
WHERE o.voucher_id IS NOT NULL
  AND o.status <> 'cancelled'
ORDER BY o.user_id, o.voucher_id, o.created_at DESC
ON CONFLICT (user_id, voucher_id) DO UPDATE
SET
    status = 'used',
    used_at = EXCLUDED.used_at,
    order_id = EXCLUDED.order_id;

COMMIT;

