import { useState } from 'react'
import { fetchAdminOrderDetail, updateAdminOrderStatus } from '../../services/admin/adminService.js'

const ORDER_STATUSES = [
  { value: 'pending', label: 'Chờ xác nhận (pending)' },
  { value: 'confirmed', label: 'Đã xác nhận (confirmed)' },
  { value: 'shipping', label: 'Đang giao hàng (shipping)' },
  { value: 'delivered', label: 'Đã giao hàng (delivered)' },
  { value: 'cancelled', label: 'Đã hủy (cancelled)' },
  { value: 'returned', label: 'Đã hoàn trả (returned)' },
]

const money = (value) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(Number(value || 0))

export default function AdminOrders() {
  const [orderIdInput, setOrderIdInput] = useState('')
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [newStatus, setNewStatus] = useState('confirmed')
  const [note, setNote] = useState('')

  async function handleLookup(e) {
    e?.preventDefault()
    const id = Number(orderIdInput)
    if (!Number.isInteger(id) || id <= 0) {
      setError('Vui lòng nhập mã đơn hàng hợp lệ (số nguyên dương).')
      return
    }
    setLoading(true); setError(''); setNotice('')
    try {
      const detail = await fetchAdminOrderDetail(id)
      setOrder(detail)
      setNewStatus(detail.status || 'confirmed')
      setNote('')
    } catch (err) { setOrder(null); setError(err.message) } finally { setLoading(false) }
  }

  async function handleUpdateStatus(e) {
    e.preventDefault()
    if (!order) return
    setSaving(true); setError(''); setNotice('')
    try {
      await updateAdminOrderStatus(order.order_id, { status: newStatus, note: note.trim() || null })
      setNotice(`Đã cập nhật trạng thái đơn #${order.order_id} sang "${newStatus}".`)
      const refreshed = await fetchAdminOrderDetail(order.order_id)
      setOrder(refreshed)
      setNote('')
    } catch (err) { setError(err.message) } finally { setSaving(false) }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">QUẢN LÝ CỬA HÀNG</p>
          <h1>Đơn hàng</h1>
          <p className="admin-subtitle">Tra cứu chi tiết đơn hàng theo mã và cập nhật trạng thái xử lý.</p>
        </div>
      </div>

      {notice && <div className="admin-alert success">{notice}<button onClick={() => setNotice('')}>×</button></div>}
      {error && <div className="admin-alert error">{error}<button onClick={() => setError('')}>×</button></div>}

      <section className="admin-panel">
        <form className="admin-toolbar" onSubmit={handleLookup}>
          <label className="admin-search">
            ⌕{' '}
            <input
              type="number"
              min="1"
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
              placeholder="Nhập mã đơn hàng (VD: 1, 2, 15)..."
            />
          </label>
          <button type="submit" className="admin-primary-button" disabled={loading}>
            {loading ? 'Đang tìm...' : 'Tra cứu đơn hàng'}
          </button>
        </form>
        <div className="admin-table-foot">
          Sử dụng API tra cứu chi tiết đơn (<code>GET /orders/&#123;order_id&#125;</code>) và cập nhật trạng thái (<code>PATCH /api/admin/orders/&#123;order_id&#125;/status</code>).
        </div>
      </section>

      {order && (
        <div className="admin-dashboard-grid">
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Đơn hàng #{order.order_id}</h2>
                <p>Khách hàng: {order.shipping_name} · {order.shipping_phone}</p>
              </div>
              <span className="admin-badge success">{order.status}</span>
            </div>

            <div style={{ padding: '0 20px 16px', display: 'grid', gap: '6px', fontSize: '14px' }}>
              <div><b>Địa chỉ nhận:</b> {order.shipping_address}</div>
              <div><b>Thanh toán:</b> {order.payment_method} ({order.payment_status})</div>
              <div><b>Phí vận chuyển:</b> {money(order.shipping_fee)} · <b>Tổng cộng:</b> {money(order.total_amount)}</div>
              {order.note && <div><b>Ghi chú khách:</b> {order.note}</div>}
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr><th>SẢN PHẨM</th><th>BIẾN THỂ</th><th>SL</th><th>ĐƠN GIÁ</th></tr></thead>
                <tbody>
                  {(order.items || []).map((item) => (
                    <tr key={item.order_item_id}>
                      <td><b>{item.product_name}</b></td>
                      <td>{item.variant_info}</td>
                      <td>{item.quantity}</td>
                      <td>{money(item.unit_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="admin-panel">
            <div className="admin-panel-heading"><div><h2>Cập nhật trạng thái</h2><p>Ghi nhận trạng thái mới vào lịch sử đơn hàng</p></div></div>
            <form onSubmit={handleUpdateStatus} style={{ padding: '0 20px 20px', display: 'grid', gap: '12px' }}>
              <label>
                Trạng thái mới
                <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                  {ORDER_STATUSES.map((st) => <option key={st.value} value={st.value}>{st.label}</option>)}
                </select>
              </label>
              <label>
                Ghi chú xử lý (tùy chọn)
                <textarea rows="3" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nhập lý do hoặc ghi chú giao vận..." />
              </label>
              <button type="submit" className="admin-primary-button" disabled={saving}>
                {saving ? 'Đang cập nhật...' : 'Lưu trạng thái đơn hàng'}
              </button>
            </form>

            {order.status_history?.length > 0 && (
              <div style={{ padding: '0 20px 20px', fontSize: '13px' }}>
                <b>Lịch sử thay đổi:</b>
                <ul style={{ marginTop: '8px', paddingLeft: '18px' }}>
                  {order.status_history.map((h) => (
                    <li key={h.history_id}>
                      <code>{h.old_status || 'khởi tạo'}</code> → <code>{h.new_status}</code>
                      {h.note ? ` (${h.note})` : ''} · {new Date(h.created_at).toLocaleString('vi-VN')}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}