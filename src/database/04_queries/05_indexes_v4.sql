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
CREATE INDEX IF NOT EXISTS idx_users_tier_downgrade
    ON users(last_delivered_order_at, last_tier_reviewed_at)
    WHERE role = 'user';
