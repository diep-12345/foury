-- Index bổ sung cho Schema V6: hỗ trợ truy vấn nhiều yêu cầu hoàn trên cùng 1 đơn hàng

CREATE INDEX IF NOT EXISTS idx_return_requests_order_id
    ON return_requests(order_id);
