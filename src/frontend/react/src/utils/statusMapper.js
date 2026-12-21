// ánh xạ trạng thái đơn hàng sang nhãn hiển thị
const labels = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
}
export default function statusMapper(status) {
  return labels[String(status || '').toLowerCase()] || status || ''
}
