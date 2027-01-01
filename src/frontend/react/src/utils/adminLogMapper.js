export const ORDER_STATUS_META = {
  pending: { label: 'Chờ xác nhận', badge: 'warning', color: '#d9931a' },
  confirmed: { label: 'Đã xác nhận', badge: 'info', color: '#5b8fb8' },
  shipping: { label: 'Đang giao', badge: 'info', color: '#4c7fa8' },
  delivered: { label: 'Đã giao', badge: 'success', color: '#4b8f6d' },
  cancelled: { label: 'Đã hủy', badge: 'danger', color: '#c15650' },
  returned: { label: 'Hoàn trả', badge: 'muted', color: '#99898c' },
}


export const PAYMENT_STATUS_META = {
  unpaid: { label: 'Chưa thanh toán', badge: 'warning' },
  paid: { label: 'Đã thanh toán', badge: 'success' },
  refunded: { label: 'Đã hoàn tiền', badge: 'muted' },
}

export const REFUND_STATUS_META = {
  not_refunded: { label: 'Chưa hoàn tiền', className: 'badge-muted' },
  pending: { label: 'Đang xử lý hoàn tiền', className: 'badge-warning' },
  partially_refunded: { label: 'Hoàn tiền một phần', className: 'badge-info' },
  refunded: { label: 'Đã hoàn tiền', className: 'badge-success' },
  failed: { label: 'Hoàn tiền thất bại', className: 'badge-danger' },
}

export const RETURN_PROCESSING_META = {
  pending: { label: 'Chờ xử lý', badge: 'warning' },
  approved: { label: 'Đã duyệt', badge: 'info' },
  receiving: { label: 'Đang nhận hàng', badge: 'info' },
  inspecting: { label: 'Đang kiểm tra', badge: 'info' },
  completed: { label: 'Hoàn tất', badge: 'success' },
  rejected: { label: 'Từ chối', badge: 'danger' },
}

export const RETURN_STATUS_META = {
  pending: { label: 'Chờ xác nhận', badge: 'warning' },
  approved: { label: 'Đã duyệt', badge: 'info' },
  processing: { label: 'Đang xử lý', badge: 'info' },
  completed: { label: 'Hoàn tất', badge: 'success' },
  rejected: { label: 'Từ chối', badge: 'danger' },
  cancelled: { label: 'Đã hủy', badge: 'muted' },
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

export function formatTimeStamp(date = new Date()) {
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function formatCompactCurrency(value) {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num)) return '0 ₫'

  const abs = Math.abs(num)
  const sign = num < 0 ? '-' : ''

  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tỷ ₫`
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr ₫`
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toLocaleString('vi-VN', { maximumFractionDigits: 0 })}k ₫`
  }

  return `${num.toLocaleString('vi-VN')} ₫`
}

export function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('vi-VN')
}

export function formatDateOnly(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('vi-VN')
}

import { Award, Crown, Gem, Medal } from 'lucide-react'

export const RANK_META = {
  diamond: { key: 'diamond', label: 'Kim cương', Icon: Gem },
  kim_cuong: { key: 'diamond', label: 'Kim cương', Icon: Gem },
  'kim cương': { key: 'diamond', label: 'Kim cương', Icon: Gem },
  gold: { key: 'gold', label: 'Vàng', Icon: Crown },
  vang: { key: 'gold', label: 'Vàng', Icon: Crown },
  vàng: { key: 'gold', label: 'Vàng', Icon: Crown },
  vip: { key: 'gold', label: 'Vàng', Icon: Crown },
  silver: { key: 'silver', label: 'Bạc', Icon: Award },
  bac: { key: 'silver', label: 'Bạc', Icon: Award },
  bạc: { key: 'silver', label: 'Bạc', Icon: Award },
  bronze: { key: 'bronze', label: 'Đồng', Icon: Medal },
  dong: { key: 'bronze', label: 'Đồng', Icon: Medal },
  đồng: { key: 'bronze', label: 'Đồng', Icon: Medal },
}

export function getRankMeta(user) {
  const raw = String(
    user?.membership_tier?.code ??
      user?.tier_code ??
      user?.rank ??
      user?.tier_name ??
      ''
  )
    .trim()
    .toLowerCase()
  if (RANK_META[raw]) return RANK_META[raw]
  if (user?.is_vip) return RANK_META.gold
  return RANK_META.bronze
}
export const LOG_FIELD_LABELS = {
  status: 'Trạng thái',
  payment_status: 'Thanh toán',
  refund_status: 'Hoàn tiền',
  refund_amount: 'Số tiền hoàn',
  stock: 'Tồn kho',
  stock_quantity: 'Tồn kho',
  name: 'Tên',
  product_name: 'Tên sản phẩm',
  base_price: 'Giá gốc',
  sale_price: 'Giá khuyến mãi',
  is_active: 'Kích hoạt',
  role: 'Vai trò',
  tier_id: 'Hạng thành viên',
  tier_name: 'Hạng thành viên',
  code: 'Mã voucher',
  discount_type: 'Loại giảm',
  discount_value: 'Mức giảm',
  min_order_amount: 'Đơn tối thiểu',
  max_discount_amount: 'Giảm tối đa',
  usage_limit: 'Giới hạn lượt',
  start_at: 'Bắt đầu',
  end_at: 'Hết hạn',
  note: 'Ghi chú',
  reason: 'Lý do',
}

export const LOG_VALUE_LABELS = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao',
  delivered: 'Đã giao',
  cancelled: 'Đã hủy',
  returned: 'Hoàn trả',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
  receiving: 'Đang nhận hàng',
  inspecting: 'Đang kiểm tra',
  completed: 'Hoàn tất',
  unpaid: 'Chưa thanh toán',
  paid: 'Đã thanh toán',
  refunded: 'Đã hoàn tiền',
  partially_refunded: 'Hoàn tiền một phần',
  not_refunded: 'Chưa hoàn tiền',
  active: 'Đang hiện',
  hidden: 'Đang ẩn',
  published: 'Đang hiện',
  admin: 'Quản trị viên',
  user: 'Khách hàng',
  percent: 'Phần trăm (%)',
  fixed: 'Số tiền cố định',
}

function formatLogFieldValue(key, val) {
  if (val === null || val === undefined || val === '') return 'Trống'
  if (typeof val === 'boolean') return val ? 'Bật' : 'Tắt'

  const lowerKey = String(key).toLowerCase()
  const rawStr = String(val).trim()
  const lowerVal = rawStr.toLowerCase()

  if (LOG_VALUE_LABELS[lowerVal]) return LOG_VALUE_LABELS[lowerVal]

  if (
    typeof val === 'number' &&
    /(price|amount|refund|discount_value)/.test(lowerKey)
  ) {
    return `${val.toLocaleString('vi-VN')} ₫`
  }

  if (typeof val === 'object') {
    try {
      return JSON.stringify(val)
    } catch {
      return 'Dữ liệu khác'
    }
  }

  return rawStr
}

export function formatLogDetailsNatural(log = {}) {
  const oldData = log?.old_data && typeof log.old_data === 'object' ? log.old_data : null
  const newData = log?.new_data && typeof log.new_data === 'object' ? log.new_data : null

  if (oldData || newData) {
    const keys = Array.from(
      new Set([...Object.keys(oldData || {}), ...Object.keys(newData || {})])
    )
    const parts = []

    for (const k of keys) {
      const label = LOG_FIELD_LABELS[k] || k.replaceAll('_', ' ')
      const hasOld = oldData && oldData[k] !== undefined
      const hasNew = newData && newData[k] !== undefined

      if (hasOld && hasNew) {
        if (JSON.stringify(oldData[k]) === JSON.stringify(newData[k])) continue
        parts.push(
          `${label}: ${formatLogFieldValue(k, oldData[k])} → ${formatLogFieldValue(k, newData[k])}`
        )
      } else if (hasNew) {
        parts.push(`${label}: ${formatLogFieldValue(k, newData[k])}`)
      } else if (hasOld) {
        parts.push(`Xóa ${label.toLowerCase()} (${formatLogFieldValue(k, oldData[k])})`)
      }
    }

    if (parts.length > 0) return parts.join(' · ')
  }

  const fallback = log?.details ?? log?.metadata ?? log?.payload
  if (!fallback) return '—'
  if (typeof fallback === 'string') return fallback || '—'
  return '—'
}
