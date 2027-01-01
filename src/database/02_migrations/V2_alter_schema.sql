BEGIN;

-- 1. Cập nhật bảng users: thêm trạng thái khóa tài khoản và thời điểm cập nhật
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Đồng bộ ON DELETE CASCADE cho revoked_tokens khi xóa user
ALTER TABLE revoked_tokens
    DROP CONSTRAINT IF EXISTS fk_revoked_tokens_user,
    ADD CONSTRAINT fk_revoked_tokens_user
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE;

-- 2. Cập nhật bảng products: theo dõi thời điểm chỉnh sửa giá/trạng thái
ALTER TABLE products
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 3. Tạo bảng vouchers (Mã giảm giá / Khuyến mãi)
CREATE TABLE IF NOT EXISTS vouchers (
    voucher_id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    discount_type VARCHAR(20) NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
    discount_value NUMERIC(14, 0) NOT NULL CHECK (discount_value > 0),
    min_order_amount NUMERIC(14, 0) NOT NULL DEFAULT 0 CHECK (min_order_amount >= 0),
    max_discount_amount NUMERIC(14, 0) CHECK (max_discount_amount IS NULL OR max_discount_amount >= 0),
    usage_limit INT CHECK (usage_limit IS NULL OR usage_limit > 0),
    used_count INT NOT NULL DEFAULT 0 CHECK (used_count >= 0),
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_voucher_dates CHECK (end_at > start_at),
    CONSTRAINT chk_voucher_usage CHECK (usage_limit IS NULL OR used_count <= usage_limit)
);

-- 4. Cập nhật bảng orders: thêm ghi chú, voucher áp dụng, tiền giảm giá, updated_at
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS voucher_id INT REFERENCES vouchers(voucher_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(14, 0) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    ADD COLUMN IF NOT EXISTS note TEXT,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 5. Tạo bảng lưu lịch sử trạng thái đơn hàng
CREATE TABLE IF NOT EXISTS order_status_history (
    history_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id INT NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
    old_status VARCHAR(20) CHECK (old_status IN ('pending', 'confirmed', 'shipping', 'delivered', 'cancelled', 'returned')),
    new_status VARCHAR(20) NOT NULL CHECK (new_status IN ('pending', 'confirmed', 'shipping', 'delivered', 'cancelled', 'returned')),
    changed_by INT REFERENCES users(user_id) ON DELETE SET NULL,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 6. Ràng buộc bảng return_requests: mỗi đơn chỉ tạo tối đa 1 yêu cầu hoàn + theo dõi cập nhật
ALTER TABLE return_requests
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD CONSTRAINT uq_return_requests_order_id UNIQUE (order_id);

-- 7. Chống trùng lặp đánh giá trên cùng một mục đơn hàng đã mua
ALTER TABLE reviews
    ADD CONSTRAINT uq_reviews_order_item UNIQUE (order_item_id);

-- 8. Cập nhật bảng blog_comments: thêm trạng thái kiểm duyệt ẩn/hiện
ALTER TABLE blog_comments
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'visible'
        CHECK (status IN ('visible', 'hidden'));

-- 9. Cập nhật bảng chat_sessions: đặt giá trị mặc định cho cột title đã có ở V1
ALTER TABLE chat_sessions
    ALTER COLUMN title SET DEFAULT 'Cuộc trò chuyện mới';

COMMIT;