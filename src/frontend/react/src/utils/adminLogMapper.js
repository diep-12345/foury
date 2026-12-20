// Từ điển chuyển đổi mã hành động, tên bảng và trạng thái backend sang tiếng Việt dễ đọc

export const ACTION_LABEL_MAP = {
  // Sản phẩm
  CREATE_PRODUCT: { label: 'Thêm sản phẩm mới', tone: 'success', group: 'Sản phẩm' },
  UPDATE_PRODUCT: { label: 'Cập nhật sản phẩm', tone: 'info', group: 'Sản phẩm' },
  DELETE_PRODUCT: { label: 'Xóa sản phẩm', tone: 'danger', group: 'Sản phẩm' },
  UPDATE_PRODUCT_PRICE: { label: 'Điều chỉnh giá sản phẩm', tone: 'warning', group: 'Sản phẩm' },
  UPDATE_STOCK: { label: 'Cập nhật tồn kho / biến thể', tone: 'info', group: 'Sản phẩm' },

  // Danh mục
  CREATE_CATEGORY: { label: 'Tạo danh mục mới', tone: 'success', group: 'Danh mục' },
  UPDATE_CATEGORY: { label: 'Cập nhật danh mục', tone: 'info', group: 'Danh mục' },
  DELETE_CATEGORY: { label: 'Xóa danh mục', tone: 'danger', group: 'Danh mục' },

  // Đơn hàng
  UPDATE_ORDER_STATUS: { label: 'Cập nhật trạng thái đơn hàng', tone: 'info', group: 'Đơn hàng' },
  CANCEL_ORDER: { label: 'Từ chối / Hủy đơn hàng', tone: 'danger', group: 'Đơn hàng' },

  // Người dùng
  LOCK_USER: { label: 'Khóa / Hạn chế tài khoản', tone: 'danger', group: 'Người dùng' },
  UNLOCK_USER: { label: 'Mở khóa / Cập nhật tài khoản', tone: 'success', group: 'Người dùng' },

  // Voucher
  CREATE_VOUCHER: { label: 'Tạo mã giảm giá', tone: 'success', group: 'Khuyến mãi' },
  UPDATE_VOUCHER: { label: 'Cập nhật mã giảm giá', tone: 'info', group: 'Khuyến mãi' },

  // Đánh giá
  HIDE_REVIEW: { label: 'Ẩn đánh giá khách hàng', tone: 'warning', group: 'Đánh giá' },
  SHOW_REVIEW: { label: 'Hiển thị lại đánh giá', tone: 'success', group: 'Đánh giá' },

  // Hoàn trả & hoàn tiền
  APPROVE_RETURN: { label: 'Duyệt yêu cầu hoàn trả', tone: 'success', group: 'Hoàn trả' },
  REJECT_RETURN: { label: 'Từ chối yêu cầu hoàn trả', tone: 'danger', group: 'Hoàn trả' },
  PROCESS_REFUND: { label: 'Xác nhận hoàn tiền', tone: 'success', group: 'Hoàn trả' },

  // Bài viết & bình luận
  HIDE_BLOG: { label: 'Ẩn / Từ chối bài viết', tone: 'warning', group: 'Bài viết' },
  SHOW_BLOG: { label: 'Duyệt đăng bài viết', tone: 'success', group: 'Bài viết' },
  HIDE_COMMENT: { label: 'Ẩn bình luận', tone: 'warning', group: 'Bài viết' },
  SHOW_COMMENT: { label: 'Hiển thị lại bình luận', tone: 'success', group: 'Bài viết' },
}

export const TABLE_LABEL_MAP = {
  products: 'Sản phẩm',
  product_variants: 'Biến thể / Kho hàng',
  product_images: 'Hình ảnh sản phẩm',
  categories: 'Danh mục',
  users: 'Người dùng',
  orders: 'Đơn hàng',
  order_items: 'Chi tiết đơn hàng',
  return_requests: 'Yêu cầu hoàn trả',
  refunds: 'Giao dịch hoàn tiền',
  reviews: 'Đánh giá sản phẩm',
  blogs: 'Bài viết',
  blog_comments: 'Bình luận bài viết',
  vouchers: 'Mã giảm giá',
}

export const ORDER_STATUS_META = {
  pending: { label: 'Chờ xác nhận', badge: 'warning', color: '#d99043' },
  confirmed: { label: 'Đã xác nhận', badge: 'info', color: '#5c8ab8' },
  shipping: { label: 'Đang giao hàng', badge: 'lavender', color: '#8a77b5' },
  delivered: { label: 'Đã giao thành công', badge: 'success', color: '#4d9b76' },
  cancelled: { label: 'Đã hủy / Từ chối', badge: 'danger', color: '#c45c5c' },
  returned: { label: 'Đã hoàn trả', badge: 'muted', color: '#948688' },
}

export const PAYMENT_STATUS_META = {
  unpaid: { label: 'Chưa thanh toán', badge: 'warning' },
  paid: { label: 'Đã thanh toán', badge: 'success' },
  refunded: { label: 'Đã hoàn tiền', badge: 'muted' },
}

export const RETURN_STATUS_META = {
  pending: { label: 'Chờ duyệt', badge: 'warning' },
  approved: { label: 'Đã chấp nhận', badge: 'success' },
  rejected: { label: 'Đã từ chối', badge: 'danger' },
}

export const RETURN_PROCESSING_META = {
  not_started: { label: 'Chưa xử lý', badge: 'muted' },
  awaiting_pickup: { label: 'Chờ lấy hàng hoàn', badge: 'warning' },
  picked_up: { label: 'Đã lấy hàng hoàn', badge: 'info' },
  received: { label: 'Kho đã nhận hàng', badge: 'info' },
  inspecting: { label: 'Đang kiểm tra hàng', badge: 'lavender' },
  completed: { label: 'Hoàn tất kiểm hàng', badge: 'success' },
}

export const REFUND_STATUS_META = {
  not_refunded: { label: 'Chưa hoàn tiền', badge: 'warning' },
  refunded: { label: 'Đã hoàn tiền', badge: 'success' },
}

export const BLOG_STATUS_META = {
  published: { label: 'Đã duyệt', badge: 'success' },
  pending: { label: 'Chờ duyệt', badge: 'warning' },
  rejected: { label: 'Từ chối', badge: 'danger' },
  hidden: { label: 'Từ chối', badge: 'danger' },
}

export function getActionMeta(actionCode, newData) {
  if (!actionCode) return { label: 'Thao tác khác', tone: 'muted', group: 'Hệ thống' }
  const normalized = String(actionCode).trim().toUpperCase()
  const base = ACTION_LABEL_MAP[normalized]
  if (normalized === 'UPDATE_CATEGORY' && newData?.deleted) {
    return { label: 'Xóa danh mục', tone: 'danger', group: 'Danh mục' }
  }
  if (normalized === 'LOCK_USER' && newData?.deleted) {
    return { label: 'Xóa tài khoản người dùng', tone: 'danger', group: 'Người dùng' }
  }
  if (normalized === 'LOCK_USER' && newData?.role === 'user') {
    return { label: 'Hạ quyền về Người dùng', tone: 'warning', group: 'Người dùng' }
  }
  if (normalized === 'UNLOCK_USER' && newData?.role === 'admin') {
    return { label: 'Cấp quyền Quản trị viên', tone: 'info', group: 'Người dùng' }
  }
  if (normalized === 'HIDE_BLOG' && newData?.deleted) {
    return { label: 'Xóa bài viết', tone: 'danger', group: 'Bài viết' }
  }
  if (normalized === 'UPDATE_PRODUCT' && newData?.status === 'hidden') {
    return { label: 'Ngừng bán sản phẩm', tone: 'warning', group: 'Sản phẩm' }
  }
  if (normalized === 'UPDATE_PRODUCT' && newData?.status === 'active') {
    return { label: 'Mở bán lại sản phẩm', tone: 'success', group: 'Sản phẩm' }
  }
  if (base) return base
  return {
    label: String(actionCode).replaceAll('_', ' ').toLowerCase(),
    tone: 'muted',
    group: 'Hệ thống',
  }
}

export function getTableLabel(tableName) {
  if (!tableName) return 'Hệ thống'
  return TABLE_LABEL_MAP[String(tableName).toLowerCase()] || tableName
}

export function formatTargetDisplay(tableName, targetId) {
  const tableLabel = getTableLabel(tableName)
  if (targetId == null) return tableLabel
  const prefixes = {
    products: 'SP',
    product_variants: 'BT',
    categories: 'DM',
    users: 'ND',
    orders: 'ĐH',
    return_requests: 'HT',
    refunds: 'RF',
    reviews: 'ĐG',
    blogs: 'BV',
    blog_comments: 'BL',
    vouchers: 'VC',
  }
  const prefix = prefixes[String(tableName || '').toLowerCase()]
  return prefix ? `${prefix}-${String(targetId).padStart(4, '0')}` : `#${targetId}`
}

export function formatCurrency(value) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(Number(value || 0))
}

export function formatCompactCurrency(value) {
  const num = Number(value || 0)
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} tỷ`
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')} tr`
  if (num >= 1_000) return `${Math.round(num / 1_000)}k`
  return String(num)
}

export function formatNumber(value) {
  return new Intl.NumberFormat('vi-VN').format(Number(value || 0))
}

export function formatDateTime(iso) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDateOnly(iso) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export function formatTimeStamp(date = new Date()) {
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export const ACTION_FILTER_OPTIONS = Object.entries(ACTION_LABEL_MAP).map(([code, meta]) => ({
  value: code,
  label: meta.label,
  group: meta.group,
}))

export const TABLE_FILTER_OPTIONS = Object.entries(TABLE_LABEL_MAP).map(([value, label]) => ({
  value,
  label,
}))
