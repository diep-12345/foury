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
  partially_refunded: { label: 'Đã hoàn một phần', badge: 'warning' },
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
  const number = Number(value ?? 0)

  if (number >= 1_000_000_000) {
    return `${(number / 1_000_000_000).toLocaleString('vi-VN', {
      maximumFractionDigits: 1,
    })} tỷ`
  }

  if (number >= 1_000_000) {
    return `${(number / 1_000_000).toLocaleString('vi-VN', {
      maximumFractionDigits: 1,
    })} tr`
  }

  if (number >= 1_000) {
    return `${(number / 1_000).toLocaleString('vi-VN', {
      maximumFractionDigits: 1,
    })} nghìn`
  }

  return `${number.toLocaleString('vi-VN')} ₫`
}

export function formatDateOnly(value) {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export const RETURN_STATUS_META = {
  pending: { label: 'Chờ duyệt', badge: 'warning' },
  approved: { label: 'Đã chấp nhận', badge: 'success' },
  rejected: { label: 'Đã từ chối', badge: 'danger' },
}

export const RETURN_PROCESSING_META = {
  awaiting_pickup: { label: 'Chờ lấy hàng', badge: 'warning' },
  picked_up: { label: 'Đã lấy hàng', badge: 'info' },
  received: { label: 'Đã nhận hàng tại kho', badge: 'info' },
  inspecting: { label: 'Đang kiểm tra', badge: 'info' },
  completed: { label: 'Đã hoàn tất kiểm tra', badge: 'success' },
}

export const REFUND_STATUS_META = {
  not_refunded: { label: 'Chưa hoàn tiền', badge: 'warning' },
  refunded: { label: 'Đã hoàn tiền', badge: 'success' },
}