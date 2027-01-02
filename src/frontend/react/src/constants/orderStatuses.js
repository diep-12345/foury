// khai báo tập trung các trạng thái đơn hàng
export const ORDER_STATUSES = Object.freeze({
  // chờ xác nhận
  PENDING: 'pending',
  // đã xác nhận
  CONFIRMED: 'confirmed',
  // đang vận chuyển
  SHIPPING: 'shipping',
  // đã giao hàng
  COMPLETED: 'completed',
  // đã hủy
  CANCELLED: 'cancelled',
})
