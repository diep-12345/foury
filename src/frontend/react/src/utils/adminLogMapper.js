export const ORDER_STATUS_META = {
  pending: { label: 'Chờ xác nhận', badge: 'warning' },
  confirmed: { label: 'Đã xác nhận', badge: 'info' },
  shipping: { label: 'Đang giao', badge: 'info' },
  delivered: { label: 'Đã giao', badge: 'success' },
  cancelled: { label: 'Đã hủy', badge: 'danger' },
  returned: { label: 'Hoàn trả', badge: 'muted' },
}

export const PAYMENT_STATUS_META = {
  unpaid: { label: 'Chưa thanh toán', badge: 'warning' },
  paid: { label: 'Đã thanh toán', badge: 'success' },
  refunded: { label: 'Đã hoàn tiền', badge: 'muted' },
}

export const LOG_ACTION_LABELS = {
  APPROVE_RETURN: 'Duyệt hoàn trả',
  REJECT_RETURN: 'Từ chối hoàn trả',
  UPDATE_RETURN_STATUS: 'Cập nhật thu hồi',
  REFUND_RETURN: 'Ghi nhận hoàn tiền',
  UPDATE_STOCK: 'Cập nhật tồn kho',
  CREATE_PRODUCT: 'Thêm sản phẩm',
  UPDATE_PRODUCT: 'Sửa sản phẩm',
  DELETE_PRODUCT: 'Xóa sản phẩm',
  UPDATE_ORDER_STATUS: 'Đổi trạng thái đơn',
  CREATE_VOUCHER: 'Tạo voucher',
  UPDATE_VOUCHER: 'Sửa voucher',
  DELETE_VOUCHER: 'Xóa voucher',
  UPDATE_USER_ROLE: 'Đổi quyền tài khoản',
  REVIEW_MEMBERSHIP: 'Xét hạng thành viên',
}

export const LOG_TARGET_LABELS = {
  vouchers: 'Voucher',
  products: 'Sản phẩm',
  orders: 'Đơn hàng',
  returns: 'Yêu cầu hoàn trả',
  return_requests: 'Yêu cầu hoàn trả',
  product_variants: 'Biến thể sản phẩm',
  users: 'Người dùng',
  blogs: 'Bài viết',
  reviews: 'Đánh giá',
}

export function formatActionLabel(action) {
  if (!action) return 'Thao tác khác'
  const key = String(action).trim().toUpperCase()
  if (LOG_ACTION_LABELS[key]) return LOG_ACTION_LABELS[key]
  const readable = key.replaceAll('_', ' ').toLowerCase()
  return readable.charAt(0).toUpperCase() + readable.slice(1)
}

export function formatTargetLabel(target) {
  if (!target) return '—'
  const key = String(target).trim().toLowerCase()
  if (LOG_TARGET_LABELS[key]) return LOG_TARGET_LABELS[key]
  const readable = key.replaceAll('_', ' ')
  return readable.charAt(0).toUpperCase() + readable.slice(1)
}

export function formatActorDisplay(log = {}) {
  const actorId = log.actor_id ?? log.admin_id ?? log.user_id
  const name =
    log.actor_name ||
    log.admin_name ||
    (actorId ? `Quản trị viên #${actorId}` : 'Quản trị viên')

  return {
    name,
    subLabel: actorId ? `ID #${actorId}` : 'Hệ thống',
  }
}

export function formatNumber(value) {
  return Number(value ?? 0).toLocaleString('vi-VN')
}

export function formatCurrency(value) {
  return `${Number(value ?? 0).toLocaleString('vi-VN')} ₫`
}

export function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('vi-VN')
}

export function formatTimeStamp(date = new Date()) {
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}
export function formatCompactCurrency(value) {
  const num = Number(value || 0)
  if (!Number.isFinite(num)) return '0'
  const abs = Math.abs(num)
  if (abs >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`
  if (abs >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (abs >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  return String(Math.round(num))
}

export function formatDateOnly(value) {
  if (!value) return '—'
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}
export const RETURN_STATUS_META = {
  pending: { label: 'Chờ duyệt', badge: 'warning' },
  requested: { label: 'Yêu cầu hoàn trả', badge: 'warning' },
  approved: { label: 'Đã duyệt', badge: 'info' },
  rejected: { label: 'Từ chối', badge: 'danger' },
  processing: { label: 'Đang xử lý', badge: 'info' },
  completed: { label: 'Hoàn tất', badge: 'success' },
  cancelled: { label: 'Đã hủy', badge: 'muted' },
}

export const RETURN_PROCESSING_META = {
  pending: { label: 'Chờ tiếp nhận', badge: 'warning' },
  waiting_item: { label: 'Chờ nhận hàng', badge: 'info' },
  received: { label: 'Đã nhận hàng', badge: 'info' },
  inspecting: { label: 'Đang kiểm tra', badge: 'info' },
  approved: { label: 'Đủ điều kiện', badge: 'success' },
  rejected: { label: 'Không đủ điều kiện', badge: 'danger' },
  done: { label: 'Đã xử lý', badge: 'success' },
  completed: { label: 'Hoàn tất', badge: 'success' },
}

export const REFUND_STATUS_META = {
  none: { label: 'Chưa phát sinh', badge: 'muted' },
  pending: { label: 'Chờ hoàn tiền', badge: 'warning' },
  processing: { label: 'Đang hoàn tiền', badge: 'info' },
  refunded: { label: 'Đã hoàn tiền', badge: 'success' },
  completed: { label: 'Đã hoàn tiền', badge: 'success' },
  failed: { label: 'Thất bại', badge: 'danger' },
  rejected: { label: 'Từ chối hoàn', badge: 'danger' },
}