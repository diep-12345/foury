ALTER TABLE reviews DROP CONSTRAINT IF EXISTS uq_reviews_order_item;
ALTER TABLE chat_sessions DROP COLUMN IF EXISTS title;