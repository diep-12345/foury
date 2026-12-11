-- Các chỉ mục áp dụng cho Schema gốc 

-- 1. Khóa duy nhất có điều kiện cho nghiệp vụ
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_default_address
    ON user_addresses(user_id)
    WHERE is_default = TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS uq_product_primary_image
    ON product_images(product_id)
    WHERE is_primary = TRUE;

-- 2. Danh mục, sản phẩm và biến thể
CREATE INDEX IF NOT EXISTS idx_products_category_status_created
    ON products(category_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_products_status_effective_price
    ON products(status, (COALESCE(sale_price, base_price)));

CREATE INDEX IF NOT EXISTS idx_product_variants_product_id
    ON product_variants(product_id);

CREATE INDEX IF NOT EXISTS idx_product_images_product_color
    ON product_images(product_id, color, is_primary DESC);

-- 3. Giỏ hàng
CREATE INDEX IF NOT EXISTS idx_cart_items_cart_id
    ON cart_items(cart_id);

-- 4. Đơn hàng và chi tiết đơn hàng
CREATE INDEX IF NOT EXISTS idx_orders_user_created
    ON orders(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_status_created
    ON orders(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_created_at
    ON orders(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id
    ON order_items(order_id);

CREATE INDEX IF NOT EXISTS idx_order_items_variant_id
    ON order_items(variant_id);

-- 5. Hoàn hàng và đánh giá
CREATE INDEX IF NOT EXISTS idx_return_requests_status_created
    ON return_requests(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reviews_product_status_created
    ON reviews(product_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reviews_user_id
    ON reviews(user_id);

-- 6. Xác thực & Nhật ký quản trị
CREATE INDEX IF NOT EXISTS idx_email_verification_tokens_user_id
    ON email_verification_tokens(user_id);

CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires_at
    ON revoked_tokens(expires_at);

CREATE INDEX IF NOT EXISTS idx_admin_logs_admin_created
    ON admin_logs(admin_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_logs_target
    ON admin_logs(target_table, target_id);

-- 7. Blog & Chatbot
CREATE INDEX IF NOT EXISTS idx_blogs_status_created
    ON blogs(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_blog_comments_parent_id
    ON blog_comments(parent_id)
    WHERE parent_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_started
    ON chat_sessions(user_id, started_at DESC)
    WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chat_messages_session_created
    ON chat_messages(session_id, created_at ASC);
