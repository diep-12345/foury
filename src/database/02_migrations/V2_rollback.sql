-- Hoàn tác toàn bộ thay đổi cấu trúc của V2_alter_schema.sql


BEGIN;

-- Hoàn tác bảng chat_sessions: bỏ giá trị DEFAULT của cột title (trả về trạng thái V1)
ALTER TABLE chat_sessions
    ALTER COLUMN title DROP DEFAULT;

-- Hoàn tác bảng blog_comments: xóa cột status kiểm duyệt
ALTER TABLE blog_comments
    DROP COLUMN IF EXISTS status;

-- Hoàn tác bảng reviews: xóa ràng buộc chống đánh giá trùng lặp trên 1 order_item_id
ALTER TABLE reviews
    DROP CONSTRAINT IF EXISTS uq_reviews_order_item;

-- Hoàn tác bảng return_requests: xóa ràng buộc unique order_id và cột updated_at
ALTER TABLE return_requests
    DROP CONSTRAINT IF EXISTS uq_return_requests_order_id,
    DROP COLUMN IF EXISTS updated_at;

-- Xóa bảng lưu lịch sử trạng thái đơn hàng
DROP TABLE IF EXISTS order_status_history;

-- Hoàn tác bảng orders: xóa các cột voucher_id, discount_amount, note, updated_at
ALTER TABLE orders
    DROP COLUMN IF EXISTS voucher_id,
    DROP COLUMN IF EXISTS discount_amount,
    DROP COLUMN IF EXISTS note,
    DROP COLUMN IF EXISTS updated_at;

-- Xóa bảng mã giảm giá (vouchers)
DROP TABLE IF EXISTS vouchers;

-- Hoàn tác bảng products: xóa cột updated_at
ALTER TABLE products
    DROP COLUMN IF EXISTS updated_at;

-- Hoàn tác khóa ngoại bảng revoked_tokens về mặc định ON DELETE NO ACTION như V1
ALTER TABLE revoked_tokens
    DROP CONSTRAINT IF EXISTS fk_revoked_tokens_user,
    ADD CONSTRAINT fk_revoked_tokens_user
        FOREIGN KEY (user_id) REFERENCES users(user_id);

-- Hoàn tác bảng users: xóa cột is_active và updated_at
ALTER TABLE users
    DROP COLUMN IF EXISTS is_active,
    DROP COLUMN IF EXISTS updated_at;

COMMIT;