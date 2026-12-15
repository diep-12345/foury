-- Kiểm tra toàn vẹn quan hệ liên bảng và logic nghiệp vụ (Schema V2 và V3)

-- 1. Kiểm tra sự tồn tại của các bảng mới 
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
      'vouchers',
      'order_status_history',
      'return_items',
      'return_images',
      'return_status_history',
      'refunds',
      'password_reset_tokens'
  );

-- 2. Kiểm tra các cột mới được thêm vào bảng cũ 
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
      (table_name = 'users' AND column_name IN ('is_active', 'updated_at'))
      OR (table_name = 'products' AND column_name = 'updated_at')
      OR (table_name = 'orders' AND column_name IN ('voucher_id', 'discount_amount', 'note', 'updated_at'))
      OR (table_name = 'blog_comments' AND column_name = 'status')
      OR (table_name = 'return_requests' AND column_name IN ('return_method', 'processing_status', 'decision_reason', 'decided_by', 'decided_at'))
  );

-- 3. Kiểm tra dữ liệu cũ sau khi nâng cấp không bị NULL bất thường ở các cột NOT NULL mới
SELECT COUNT(*) AS invalid_users FROM users WHERE is_active IS NULL OR updated_at IS NULL;
SELECT COUNT(*) AS invalid_orders FROM orders WHERE discount_amount IS NULL OR updated_at IS NULL;
SELECT COUNT(*) AS invalid_returns FROM return_requests WHERE return_method IS NULL OR processing_status IS NULL;