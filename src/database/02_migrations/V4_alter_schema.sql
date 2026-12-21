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

-- 2. Mở rộng bảng users để lưu hạng hiện tại, chỉ số tích lũy trong 1 năm và mốc xét tụt hạng
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS tier_id INT REFERENCES membership_tiers(tier_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS total_spent NUMERIC(14, 0) NOT NULL DEFAULT 0 CHECK (total_spent >= 0),
    ADD COLUMN IF NOT EXISTS completed_orders_count INT NOT NULL DEFAULT 0 CHECK (completed_orders_count >= 0),
    ADD COLUMN IF NOT EXISTS tier_updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS last_delivered_order_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS last_tier_reviewed_at TIMESTAMPTZ;

-- 3. Mở rộng bảng vouchers: gắn hạng tối thiểu, mô tả, giới hạn mỗi user và ràng buộc giá
ALTER TABLE vouchers
    ADD COLUMN IF NOT EXISTS min_tier_id INT REFERENCES membership_tiers(tier_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS title VARCHAR(150),
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS per_user_limit INT NOT NULL DEFAULT 1 CHECK (per_user_limit > 0);

-- Gán hạng mặc định 'Đồng' cho các voucher đã có trước khi chạy V4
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

-- Xóa signature cũ (nếu có) trước khi tạo bản có tham số chu kỳ 1 năm
DROP FUNCTION IF EXISTS fn_recalculate_user_tier(INT);

CREATE OR REPLACE FUNCTION fn_recalculate_user_tier(
    p_user_id INT,
    p_as_of TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
)
RETURNS VOID AS $$
DECLARE
    v_window_start TIMESTAMPTZ := p_as_of - INTERVAL '1 year';
    v_total_spent NUMERIC(14, 0);
    v_completed_orders INT;
    v_last_delivered_at TIMESTAMPTZ;
    v_current_level SMALLINT;
    v_tier_updated_at TIMESTAMPTZ;
    v_last_tier_reviewed_at TIMESTAMPTZ;
    v_user_created_at TIMESTAMPTZ;
    v_earned_level SMALLINT;
    v_final_level SMALLINT;
    v_new_tier_id INT;
    v_new_tier_updated_at TIMESTAMPTZ;
BEGIN
    SELECT
        COALESCE(mt.tier_level, 1),
        u.tier_updated_at,
        u.last_tier_reviewed_at,
        u.created_at
    INTO v_current_level, v_tier_updated_at, v_last_tier_reviewed_at, v_user_created_at
    FROM users u
    LEFT JOIN membership_tiers mt ON mt.tier_id = u.tier_id
    WHERE u.user_id = p_user_id;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    -- Chỉ tính các đơn giao thành công trong vòng 1 năm gần nhất; quá 1 năm sẽ reset tích lũy
    SELECT
        COALESCE(SUM(total_amount), 0),
        COUNT(*)::INT
    INTO v_total_spent, v_completed_orders
    FROM orders
    WHERE user_id = p_user_id
      AND status = 'delivered'
      AND created_at >= v_window_start
      AND created_at <= p_as_of;

    SELECT MAX(created_at)
    INTO v_last_delivered_at
    FROM orders
    WHERE user_id = p_user_id
      AND status = 'delivered'
      AND created_at <= p_as_of;

    SELECT COALESCE(MAX(tier_level), 1)::SMALLINT
    INTO v_earned_level
    FROM membership_tiers
    WHERE min_spent <= v_total_spent
      AND min_orders <= v_completed_orders;

    v_final_level := v_current_level;
    v_new_tier_updated_at := v_tier_updated_at;

    IF v_last_delivered_at IS NULL OR v_last_delivered_at < v_window_start THEN
        -- Sau 1 năm không có đơn delivered: reset tiến độ tăng hạng
        v_total_spent := 0;
        v_completed_orders := 0;

        -- Tụt 1 hạng nếu đã quá 1 năm kể từ lần mua cuối (hoặc lần cập nhật/tụt hạng cuối)
        IF v_current_level > 1
           AND GREATEST(
               COALESCE(v_last_delivered_at, v_user_created_at),
               COALESCE(v_last_tier_reviewed_at, v_tier_updated_at)
           ) <= v_window_start THEN
            v_final_level := GREATEST(1, v_current_level - 1);
            v_new_tier_updated_at := p_as_of;
        END IF;
    ELSE
        -- Có mua trong vòng 1 năm: tăng hạng nếu đạt đủ điều kiện của hạng cao hơn
        IF v_earned_level > v_current_level THEN
            v_final_level := v_earned_level;
            v_new_tier_updated_at := p_as_of;
        END IF;
    END IF;

    SELECT tier_id
    INTO v_new_tier_id
    FROM membership_tiers
    WHERE tier_level = v_final_level
    LIMIT 1;

    UPDATE users
    SET
        total_spent = v_total_spent,
        completed_orders_count = v_completed_orders,
        last_delivered_order_at = v_last_delivered_at,
        tier_id = COALESCE(v_new_tier_id, tier_id),
        tier_updated_at = v_new_tier_updated_at,
        last_tier_reviewed_at = p_as_of,
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = p_user_id;

    -- Cấp voucher tương ứng nếu user tăng hạng (hoặc còn thiếu voucher ở hạng hiện tại)
    PERFORM fn_grant_vouchers_for_user(p_user_id);
END;
$$ LANGUAGE plpgsql;

-- Hàm job định kỳ (gọi mỗi ngày/mỗi tháng): reset tích lũy quá 1 năm và tụt 1 hạng cho user không mua hàng
CREATE OR REPLACE FUNCTION fn_process_yearly_tier_downgrade(
    p_as_of TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
)
RETURNS INT AS $$
DECLARE
    v_window_start TIMESTAMPTZ := p_as_of - INTERVAL '1 year';
    v_affected INT := 0;
    v_rec RECORD;
    v_old_tier_id INT;
    v_old_spent NUMERIC(14, 0);
    v_old_orders INT;
    v_new_tier_id INT;
    v_new_spent NUMERIC(14, 0);
    v_new_orders INT;
BEGIN
    FOR v_rec IN
        SELECT u.user_id, u.tier_id, u.total_spent, u.completed_orders_count
        FROM users u
        LEFT JOIN membership_tiers mt ON mt.tier_id = u.tier_id
        WHERE u.role = 'user'
          AND (
              u.total_spent > 0
              OR u.completed_orders_count > 0
              OR COALESCE(mt.tier_level, 1) > 1
          )
          AND (
              u.last_delivered_order_at IS NULL
              OR u.last_delivered_order_at < v_window_start
          )
          AND (
              u.last_tier_reviewed_at IS NULL
              OR u.last_tier_reviewed_at <= v_window_start
          )
    LOOP
        v_old_tier_id := v_rec.tier_id;
        v_old_spent := v_rec.total_spent;
        v_old_orders := v_rec.completed_orders_count;

        PERFORM fn_recalculate_user_tier(v_rec.user_id, p_as_of);

        SELECT tier_id, total_spent, completed_orders_count
        INTO v_new_tier_id, v_new_spent, v_new_orders
        FROM users
        WHERE user_id = v_rec.user_id;

        IF v_new_tier_id IS DISTINCT FROM v_old_tier_id
           OR v_new_spent IS DISTINCT FROM v_old_spent
           OR v_new_orders IS DISTINCT FROM v_old_orders THEN
            v_affected := v_affected + 1;
        END IF;
    END LOOP;

    RETURN v_affected;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_trg_orders_update_user_tier()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.status = 'delivered' THEN
            PERFORM fn_recalculate_user_tier(NEW.user_id, CURRENT_TIMESTAMP);
        END IF;
    ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.status = 'delivered' OR OLD.status = 'delivered' THEN
            PERFORM fn_recalculate_user_tier(NEW.user_id, CURRENT_TIMESTAMP);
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

-- 6. Đồng bộ lại hạng và ví voucher cho dữ liệu hiện có (chỉ tính tích lũy trong vòng 1 năm)
WITH user_stats AS (
    SELECT
        u.user_id,
        COALESCE(
            SUM(o.total_amount) FILTER (
                WHERE o.status = 'delivered'
                  AND o.created_at >= CURRENT_TIMESTAMP - INTERVAL '1 year'
            ),
            0
        ) AS spent,
        COUNT(o.order_id) FILTER (
            WHERE o.status = 'delivered'
              AND o.created_at >= CURRENT_TIMESTAMP - INTERVAL '1 year'
        )::INT AS cnt,
        MAX(o.created_at) FILTER (WHERE o.status = 'delivered') AS last_delivered_at
    FROM users u
    LEFT JOIN orders o ON o.user_id = u.user_id
    GROUP BY u.user_id
)
UPDATE users u
SET
    total_spent = us.spent,
    completed_orders_count = us.cnt,
    last_delivered_order_at = us.last_delivered_at,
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


-- Cơ chế Yêu thích và Theo dõi tương tác đề xuất sản phẩm
-- 1. Lưu danh sách sản phẩm user đang yêu thích
CREATE TABLE IF NOT EXISTS product_favorites (
    favorite_id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    product_id INT NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_product_favorites_user_product UNIQUE (user_id, product_id)
);

-- 2. Lưu toàn bộ lịch sử hành vi để phân tích sở thích, đề xuất SP
CREATE TABLE IF NOT EXISTS user_product_interactions (
    interaction_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    product_id INT NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    interaction_type VARCHAR(30) NOT NULL,
    order_id INT REFERENCES orders(order_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_interactions_type CHECK (
        interaction_type IN (
            'view', 'favorite', 'unfavorite',
            'add_to_cart', 'remove_from_cart', 'purchase'
        )
    ),
    CONSTRAINT ck_interactions_order_id CHECK (
        interaction_type = 'purchase' OR order_id IS NULL
    )
);

-- Thêm cột image_url vào order_items để lưu ảnh sản phẩm khi checkout
ALTER TABLE order_items
    ADD COLUMN IF NOT EXISTS image_url TEXT;

-- Backfill ảnh cho các dòng order_items cũ (ưu tiên ảnh đúng màu, không có thì lấy ảnh is_primary)
UPDATE order_items oi
SET image_url = (
    SELECT pi.image_url
    FROM product_variants pv
    JOIN product_images pi ON pi.product_id = pv.product_id
    WHERE pv.variant_id = oi.variant_id
    ORDER BY (pi.color = pv.color) DESC, pi.is_primary DESC, pi.image_id ASC
    LIMIT 1
)
WHERE oi.image_url IS NULL AND oi.variant_id IS NOT NULL;

COMMIT;

