-- 1. Khóa duy nhất có điều kiện cho nghiệp vụ

-- Mỗi user chỉ có tối đa 1 địa chỉ mặc định (is_default = TRUE)
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_default_address
    ON user_addresses(user_id)
    WHERE is_default = TRUE;

-- Mỗi sản phẩm chỉ có tối đa 1 ảnh đại diện chính (is_primary = TRUE)
CREATE UNIQUE INDEX IF NOT EXISTS uq_product_primary_image
    ON product_images(product_id)
    WHERE is_primary = TRUE;

-- 2. Danh mục, sản phẩm và biến thể (Tối ưu trang chủ, lọc danh mục, chi tiết sản phẩm)

-- Lọc sản phẩm theo danh mục, trạng thái và sắp xếp mới nhất
CREATE INDEX IF NOT EXISTS idx_products_category_status_created
    ON products(category_id, status, created_at DESC);

-- Lọc và sắp xếp theo giá bán thực tế (ưu tiên sale_price, fallback base_price)
CREATE INDEX IF NOT EXISTS idx_products_status_effective_price
    ON products(status, (COALESCE(sale_price, base_price)));

-- Truy vấn nhanh danh sách biến thể (size, màu, tồn kho) theo product_id
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id
    ON product_variants(product_id);

-- Lấy bộ ảnh theo sản phẩm và màu sắc khi người dùng chọn phân loại màu
CREATE INDEX IF NOT EXISTS idx_product_images_product_color
    ON product_images(product_id, color, is_primary DESC);

-- 3. Giỏ hàng (Tối ưu thao tác xem/cập nhật giỏ hàng)

-- Load nhanh các món hàng trong giỏ của người dùng
CREATE INDEX IF NOT EXISTS idx_cart_items_cart_id
    ON cart_items(cart_id);

-- 4. Đơn hàng

-- Lịch sử đơn hàng của từng khách hàng (sắp xếp đơn mới nhất lên đầu)
CREATE INDEX IF NOT EXISTS idx_orders_user_created
    ON orders(user_id, created_at DESC);

-- Lọc đơn theo trạng thái và báo cáo doanh thu
CREATE INDEX IF NOT EXISTS idx_orders_status_created
    ON orders(status, created_at DESC);

-- Thống kê doanh thu theo khoảng thời gian (Dashboard biểu đồ)
CREATE INDEX IF NOT EXISTS idx_orders_created_at
    ON orders(created_at DESC);

-- Đối soát nhanh các đơn hàng có áp dụng mã giảm giá
CREATE INDEX IF NOT EXISTS idx_orders_voucher_id
    ON orders(voucher_id)
    WHERE voucher_id IS NOT NULL;

-- Join nhanh chi tiết sản phẩm của một đơn hàng
CREATE INDEX IF NOT EXISTS idx_order_items_order_id
    ON order_items(order_id);

-- Thống kê top sản phẩm / biến thể bán chạy
CREATE INDEX IF NOT EXISTS idx_order_items_variant_id
    ON order_items(variant_id);

-- Truy vấn timeline lịch sử thay đổi trạng thái của đơn hàng (V2)
CREATE INDEX IF NOT EXISTS idx_order_status_history_order_created
    ON order_status_history(order_id, created_at DESC);


-- 5. Khuyến mãi và hoàn hàng

-- Tìm các mã giảm giá đang kích hoạt và còn trong thời hạn sử dụng lúc Checkout (V2)
CREATE INDEX IF NOT EXISTS idx_vouchers_active_dates
    ON vouchers(is_active, start_at, end_at)
    WHERE is_active = TRUE;

-- Admin lọc & xử lý các yêu cầu hoàn hàng đang chờ duyệt
CREATE INDEX IF NOT EXISTS idx_return_requests_status_created
    ON return_requests(status, created_at DESC);

-- 6. Đánh giá sản phẩm (Tối ưu hiển thị trang chi tiết sản phẩm và lịch sử đánh giá của user)

-- Hiển thị danh sách đánh giá công khai trên trang chi tiết SP & tính điểm trung bình
CREATE INDEX IF NOT EXISTS idx_reviews_product_status_created
    ON reviews(product_id, status, created_at DESC);

-- Xem danh sách đánh giá của một người dùng
CREATE INDEX IF NOT EXISTS idx_reviews_user_id
    ON reviews(user_id);


-- 7. Hệ thống xác thực, nhật ký thao tác và bảo mật

-- Tra cứu token xác thực email theo người dùng
CREATE INDEX IF NOT EXISTS idx_email_verification_tokens_user_id
    ON email_verification_tokens(user_id);

-- Hỗ trợ job dọn dẹp các JWT token đã hết hạn trong danh sách đen
CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires_at
    ON revoked_tokens(expires_at);

-- Tra cứu nhật ký thao tác theo quản trị viên
CREATE INDEX IF NOT EXISTS idx_admin_logs_admin_created
    ON admin_logs(admin_id, created_at DESC);

-- Tra cứu lịch sử tác động lên một đối tượng cụ thể
CREATE INDEX IF NOT EXISTS idx_admin_logs_target
    ON admin_logs(target_table, target_id);


-- 8. Blog và Chatbot

-- Danh sách bài viết đã xuất bản hiển thị trên trang Blog
CREATE INDEX IF NOT EXISTS idx_blogs_status_created
    ON blogs(status, created_at DESC);

-- Load bình luận đang hiển thị của một bài viết (kết hợp cột status của V2)
CREATE INDEX IF NOT EXISTS idx_blog_comments_blog_status_created
    ON blog_comments(blog_id, status, created_at ASC);

-- Load nhanh các bình luận trả lời (reply) theo bình luận cha
CREATE INDEX IF NOT EXISTS idx_blog_comments_parent_id
    ON blog_comments(parent_id)
    WHERE parent_id IS NOT NULL;

-- Danh sách các phiên chat gần đây của người dùng đã đăng nhập (cho Chatbot)
CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_started
    ON chat_sessions(user_id, started_at DESC)
    WHERE user_id IS NOT NULL;

-- Load toàn bộ lịch sử tin nhắn theo thứ tự thời gian trong một phiên chat
CREATE INDEX IF NOT EXISTS idx_chat_messages_session_created
    ON chat_messages(session_id, created_at ASC);