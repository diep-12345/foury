import { useEffect, useState } from 'react'
import { fetchAdminLogs } from '../../services/admin/adminService.js'


// Dictionary mapping mã hành động backend -> nhãn tiếng Việt dễ hiểu
const ACTION_LABELS = {
  create_product: 'Thêm sản phẩm mới',
  update_product: 'Cập nhật thông tin sản phẩm',
  hide_product: 'Ẩn / ngừng bán sản phẩm',
  delete_product: 'Xóa sản phẩm khỏi hệ thống',
  create_variant: 'Thêm biến thể sản phẩm',
  update_order_status: 'Cập nhật trạng thái đơn hàng',
  confirm_order: 'Xác nhận đơn hàng',
  reject_order: 'Từ chối / hủy đơn hàng',
  change_user_role: 'Thay đổi vai trò tài khoản',
  block_user: 'Khóa tài khoản người dùng',
  unblock_user: 'Mở khóa tài khoản người dùng',
  delete_user: 'Xóa tài khoản người dùng',
  decide_return: 'Phê duyệt / từ chối hoàn trả',
  process_return: 'Cập nhật tiến độ thu hồi hàng',
  record_refund: 'Ghi nhận hoàn tiền',
  create_blog: 'Tạo bài viết mới',
  update_blog: 'Cập nhật bài viết',
  approve_blog: 'Duyệt bài viết',
  reject_blog: 'Từ chối bài viết',
  delete_blog: 'Xóa bài viết',
  delete_review: 'Ẩn đánh giá sản phẩm',
}

// Dictionary mapping tên bảng dữ liệu -> nhãn tiếng Việt
const TABLE_LABELS = {
  products: 'Sản phẩm',
  product_variants: 'Biến thể sản phẩm',
  categories: 'Danh mục',
  orders: 'Đơn hàng',
  users: 'Người dùng',
  returns: 'Yêu cầu hoàn trả',
  return_requests: 'Yêu cầu hoàn trả',
  blogs: 'Bài viết',
  reviews: 'Đánh giá sản phẩm',
}

export default function AdminLogs() {
  const [logs, setLogs] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [actionFilter, setActionFilter] = useState('')
  const [actorId, setActorId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load(targetPage = page, targetLimit = limit) {
    setLoading(true)
    setError('')
    try {
      const params = { page: targetPage, limit: targetLimit }
      if (actionFilter) params.action = actionFilter
      if (actorId.trim()) params.actor_id = Number(actorId.trim())

      const data = await fetchAdminLogs(params)
      setLogs(Array.isArray(data?.items) ? data.items : [])
      setTotal(Number(data?.total || 0))
    } catch (err) {
      setError(err.message || 'Không tải được nhật ký hoạt động.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(page, limit)
  }, [page, limit])

  function handleFilter(e) {
    e.preventDefault()
    setPage(1)
    load(1, limit)
  }

  function handleReset() {
    setActionFilter('')
    setActorId('')
    setPage(1)
    load(1, limit)
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <section className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">HỆ THỐNG</p>
          <h1>Nhật ký <span>hoạt động</span></h1>
          <p className="admin-subtitle">Theo dõi lịch sử thao tác quản trị trên toàn bộ hệ thống Soléa.</p>
        </div>
        <button className="admin-outline-button" onClick={() => load(page, limit)} disabled={loading}>
          {loading ? 'Đang tải...' : '↻ Làm mới'}
        </button>
      </div>

      {error && (
        <div className="admin-alert error">
          <span>{error}</span>
          <button onClick={() => setError('')}>×</button>
        </div>
      )}

      <article className="admin-panel">
        <form className="admin-toolbar" onSubmit={handleFilter}>
          <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
            <option value="">Tất cả hành động</option>
            {Object.entries(ACTION_LABELS).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
          <input
            type="number"
            min="1"
            placeholder="Mã người thực hiện (ID)..."
            value={actorId}
            onChange={(e) => setActorId(e.target.value)}
          />
          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value))
              setPage(1)
            }}
          >
            <option value={20}>20 dòng / trang</option>
            <option value={50}>50 dòng / trang</option>
            <option value={100}>100 dòng / trang</option>
          </select>
          <button type="submit" className="admin-primary-button" disabled={loading}>Lọc</button>
          <button type="button" className="admin-outline-button" onClick={handleReset} disabled={loading}>Đặt lại</button>
          <span className="admin-result-count">Tổng: {total.toLocaleString('vi-VN')} bản ghi</span>
        </form>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>THỜI GIAN</th>
                <th>NGƯỜI THỰC HIỆN</th>
                <th>HÀNH ĐỘNG</th>
                <th>PHÂN MỤC DỮ LIỆU</th>
                <th>MÃ ĐỐI TƯỢNG</th>
                <th>CHI TIẾT</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan="6" className="table-message">Đang tải nhật ký...</td></tr>
              )}
              {!loading && logs.length === 0 && (
                <tr><td colSpan="6" className="table-message">Chưa có bản ghi nhật ký phù hợp.</td></tr>
              )}
              {!loading && logs.map((log) => (
                <tr key={log.log_id}>
                  <td>{log.created_at ? new Date(log.created_at).toLocaleString('vi-VN') : '—'}</td>
                  <td>
                    <b>{log.actor_name || `Quản trị viên #${log.actor_id}`}</b>
                    <small>ID #{log.actor_id}</small>
                  </td>
                  <td>
                    <span className="admin-badge pink">
                      {ACTION_LABELS[log.action] || log.action}
                    </span>
                  </td>
                  <td>{TABLE_LABELS[log.target_table] || log.target_table || '—'}</td>
                  <td><b>{log.target_id ? `#${log.target_id}` : '—'}</b></td>
                  <td>{log.detail || log.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="admin-table-foot" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Trang {page} / {totalPages}</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="admin-outline-button"
              disabled={loading || page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Trước
            </button>
            <button
              className="admin-outline-button"
              disabled={loading || page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Sau →
            </button>
          </div>
        </div>
      </article>
    </section>
  )
}
