-- Các chỉ mục bổ sung cho Schema V2 (V2_alter_schema.sql)

-- Đối soát nhanh các đơn hàng có áp dụng mã giảm giá
CREATE INDEX IF NOT EXISTS idx_orders_voucher_id
    ON orders(voucher_id)
    WHERE voucher_id IS NOT NULL;

-- Truy vấn timeline lịch sử thay đổi trạng thái của đơn hàng
CREATE INDEX IF NOT EXISTS idx_order_status_history_order_created
    ON order_status_history(order_id, created_at DESC);

-- Tối ưu tìm thời điểm giao hàng thành công đầu tiên (Dashboard, v_order_item_sales, báo cáo doanh thu)
CREATE INDEX IF NOT EXISTS idx_order_status_history_delivered
    ON order_status_history(order_id, created_at ASC)
    WHERE new_status = 'delivered';

-- Tìm các mã giảm giá đang kích hoạt và còn hạn sử dụng lúc Checkout
CREATE INDEX IF NOT EXISTS idx_vouchers_active_dates
    ON vouchers(is_active, start_at, end_at)
    WHERE is_active = TRUE;

-- Load bình luận đang hiển thị của một bài viết
CREATE INDEX IF NOT EXISTS idx_blog_comments_blog_status_created
    ON blog_comments(blog_id, status, created_at ASC);
