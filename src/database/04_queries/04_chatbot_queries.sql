-- Ánh xạ các query chatbot đang được chạy trong backend
-- Nguồn: routers/chatbot.py -> services/chatbot_service.py
--        -> repositories/chatbot_repository.py

-- Đọc phiên chat để xác thực quyền truy cập
SELECT *
FROM chat_sessions
WHERE session_id = :session_id;

-- Tạo phiên chat
INSERT INTO chat_sessions (user_id, title)
VALUES (:user_id, :title)
RETURNING session_id, started_at;

-- Tạo tin nhắn user hoặc bot
INSERT INTO chat_messages (session_id, role, content)
VALUES (:session_id, :role, :content)
RETURNING message_id, session_id, role, content, created_at;

-- Đếm tin nhắn để phân trang lịch sử
SELECT COUNT(message_id)
FROM chat_messages
WHERE session_id = :session_id;

-- Lấy một trang lịch sử, thứ tự cũ đến mới
SELECT *
FROM chat_messages
WHERE session_id = :session_id
ORDER BY message_id ASC
LIMIT :limit OFFSET :offset;

-- Lấy 10 tin nhắn gần nhất; service đảo danh sách để gửi theo thứ tự thời gian.
SELECT *
FROM chat_messages
WHERE session_id = :session_id
ORDER BY message_id DESC
LIMIT :limit;

-- Tìm sản phẩm active cho ngữ cảnh tư vấn.
-- Keyword và tên sản phẩm được chuẩn hóa bởi app/utils/search.py.
-- ORM eager-load thêm ảnh/biến thể; service chỉ dùng biến thể còn tồn để tạo size.
SELECT p.*
FROM products p
WHERE p.status = 'active'
  AND (
      CAST(:keyword AS text) IS NULL
      OR regexp_replace(
          translate(
              lower(p.name),
              'áàảãạăắằẳẵặâấầẩẫậđéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵ',
              'aaaaaaaaaaaaaaaaadeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyy'
          ),
          '\s+',
          '',
          'g'
      ) ILIKE '%' || CAST(:keyword AS text) || '%' ESCAPE '\'
  )
ORDER BY p.created_at DESC
LIMIT :limit;

-- Tra cứu sản phẩm active theo id trong luồng gợi ý size.
-- ORM eager-load thêm ảnh và biến thể để service tính size còn hàng.
SELECT *
FROM products
WHERE product_id = :product_id
  AND status = 'active';
