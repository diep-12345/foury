-- Các chỉ mục bổ sung cho Schema V4

-- Lọc khách hàng theo hạng thành viên
CREATE INDEX IF NOT EXISTS idx_users_tier_id
    ON users(tier_id)
    WHERE role = 'user';

-- Lọc voucher theo hạng thành viên tối thiểu
CREATE INDEX IF NOT EXISTS idx_vouchers_min_tier_active
    ON vouchers(min_tier_id, is_active, start_at, end_at)
    WHERE is_active = TRUE;

-- Truy vấn nhanh ví voucher còn khả dụng của một user khi Checkout
CREATE INDEX IF NOT EXISTS idx_user_vouchers_user_status
    ON user_vouchers(user_id, status);

CREATE INDEX IF NOT EXISTS idx_user_vouchers_voucher_id
    ON user_vouchers(voucher_id);

-- Tối ưu hàm tính lại hạng thành viên khi đơn hàng chuyển sang delivered
CREATE INDEX IF NOT EXISTS idx_orders_user_delivered
    ON orders(user_id)
    WHERE status = 'delivered';

-- Tối ưu truy vấn lấy danh sách đơn hàng của một user
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);

-- Tối ưu job xét tụt hạng hàng năm (lọc user không mua hàng quá 1 năm)
DROP INDEX IF EXISTS idx_users_tier_downgrade;
CREATE INDEX IF NOT EXISTS idx_users_tier_downgrade
    ON users(last_delivered_order_at, last_tier_reviewed_at)
    WHERE role = 'user';

-- Truy vấn danh sách sản phẩm yêu thích của một user (sắp xếp mới nhất)
CREATE INDEX IF NOT EXISTS idx_product_favorites_user_created
    ON product_favorites(user_id, created_at DESC);

-- Đếm số lượt yêu thích của một sản phẩm
CREATE INDEX IF NOT EXISTS idx_product_favorites_product_id
    ON product_favorites(product_id);

-- Tối ưu phân tích hành vi theo user và thời gian
CREATE INDEX IF NOT EXISTS idx_interactions_user_created
    ON user_product_interactions(user_id, created_at DESC);

-- Tối ưu thống kê lượt xem, thêm giỏ, mua hàng theo từng sản phẩm và loại hành vi
CREATE INDEX IF NOT EXISTS idx_interactions_product_type
    ON user_product_interactions(product_id, interaction_type);

-- Tối ưu lọc hành vi theo loại và thời gian
CREATE INDEX IF NOT EXISTS idx_interactions_type_created
    ON user_product_interactions(interaction_type, created_at DESC);

-- Tối ưu truy vấn Hybrid Recommendation theo tổ hợp (user, product, type, time)
CREATE INDEX IF NOT EXISTS idx_interactions_user_product_type_created
    ON user_product_interactions(user_id, product_id, interaction_type, created_at DESC);
    
-- Tối ưu truy vấn tương tác gắn với đơn hàng
CREATE INDEX IF NOT EXISTS idx_interactions_order_id
    ON user_product_interactions(order_id)
    WHERE order_id IS NOT NULL;