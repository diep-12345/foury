import { useCallback, useEffect, useState } from 'react'
import { Check, Eye, RefreshCw, Search, Truck, X, XCircle } from 'lucide-react'
import {
  fetchAdminOrderDetail,
  fetchAdminOrders,
  updateAdminOrderStatus,
} from '../../services/admin/adminService.js'
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatTimeStamp,
} from '../../utils/adminLogMapper.js'
import AdminPagination from '../../components/admin/AdminPagination.jsx'

const ALLOWED_NEXT_STATUS = {
  pending: [
    { value: 'confirmed', label: 'Xác nhận đơn hàng' },
    { value: 'cancelled', label: 'Từ chối / Hủy đơn hàng' },
  ],
  confirmed: [
    { value: 'shipping', label: 'Chuyển sang đang giao' },
    { value: 'cancelled', label: 'Hủy đơn hàng' },
  ],
  shipping: [
    { value: 'delivered', label: 'Đánh dấu đã giao thành công' },
  ],
  delivered: [
    { value: 'returned', label: 'Đánh dấu đã hoàn trả' },
  ],
  cancelled: [],
  returned: [],
}

const STATUS_TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'pending', label: 'Chờ xác nhận' },
  { id: 'confirmed', label: 'Đã xác nhận' },
  { id: 'shipping', label: 'Đang giao' },
  { id: 'delivered', label: 'Đã giao' },
  { id: 'cancelled', label: 'Đã hủy / Từ chối' },
  { id: 'returned', label: 'Hoàn trả' },
]

export default function AdminOrders({ initialFilter = {} }) {
  const [orders, setOrders] = useState([])
  const [total, setTotal] = useState(0)
  const [statusCounts, setStatusCounts] = useState({})
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)

  const [statusFilter, setStatusFilter] = useState(initialFilter.status || 'all')
  const [paymentFilter, setPaymentFilter] = useState('all')
  const [searchInput, setSearchInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')

  // Modal chi tiết đơn hàng
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [nextStatus, setNextStatus] = useState('')
  const [statusNote, setStatusNote] = useState('')
  const [saving, setSaving] = useState(false)

  // Modal từ chối / hủy nhanh
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchAdminOrders({
        page,
        limit,
        status: statusFilter,
        payment_status: paymentFilter,
        keyword: keyword || undefined,
        from: dateFrom || undefined,
        to: dateTo || undefined,
      })
      setOrders(res?.items || [])
      setTotal(res?.total ?? 0)
      setStatusCounts(res?.status_counts || {})
      setLastUpdated(formatTimeStamp())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [page, limit, statusFilter, paymentFilter, keyword, dateFrom, dateTo])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  function handleSearch(e) {
    e.preventDefault()
    setPage(1)
    setKeyword(searchInput.trim())
  }

  async function openDetail(orderId) {
    setLoadingDetail(true)
    setError('')
    try {
      const detail = await fetchAdminOrderDetail(orderId)
      setSelectedOrder(detail)
      const options = ALLOWED_NEXT_STATUS[detail.status] || []
      setNextStatus(options[0]?.value || '')
      setStatusNote('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingDetail(false)
    }
  }

  async function quickTransition(order, targetStatus, noteText = null) {
    const meta = ORDER_STATUS_META[targetStatus]
    if (targetStatus !== 'cancelled' && !window.confirm(`Chuyển đơn hàng #${order.order_id} sang "${meta?.label || targetStatus}"?`)) {
      return
    }
    setBusyId(order.order_id)
    setError('')
    setNotice('')
    try {
      await updateAdminOrderStatus(order.order_id, { status: targetStatus, note: noteText })
      setNotice(`Đã cập nhật đơn hàng #${order.order_id} sang "${meta?.label || targetStatus}".`)
      await loadOrders()
      if (selectedOrder?.order_id === order.order_id) {
        await openDetail(order.order_id)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function submitReject(e) {
    e.preventDefault()
    if (!rejectTarget) return
    setSaving(true)
    setError('')
    try {
      await quickTransition(rejectTarget, 'cancelled', rejectReason.trim() || 'Quản trị viên từ chối đơn hàng')
      setRejectTarget(null)
      setRejectReason('')
    } finally {
      setSaving(false)
    }
  }

  async function submitDetailStatus(e) {
    e.preventDefault()
    if (!selectedOrder || !nextStatus) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await updateAdminOrderStatus(selectedOrder.order_id, {
        status: nextStatus,
        note: statusNote.trim() || null,
      })
      const meta = ORDER_STATUS_META[nextStatus]
      setNotice(`Đã cập nhật đơn hàng #${selectedOrder.order_id} sang "${meta?.label || nextStatus}".`)
      setStatusNote('')
      await loadOrders()
      await openDetail(selectedOrder.order_id)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">QUẢN LÝ CỬA HÀNG</p>
          <h1>Đơn hàng</h1>
          <p className="admin-subtitle">
            Danh sách đơn hàng mới nhất · Xác nhận, từ chối và theo dõi tiến độ giao vận trực tiếp.
          </p>
        </div>
        <div className="admin-heading-actions">
          {lastUpdated && <span className="admin-updated-at">Cập nhật lúc {lastUpdated}</span>}
          <button type="button" className="admin-outline-button" onClick={loadOrders} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'admin-spin' : ''} /> Làm mới
          </button>
        </div>
      </div>

      {notice && (
        <div className="admin-alert success">
          <span>{notice}</span>
          <button onClick={() => setNotice('')}>×</button>
        </div>
      )}
      {error && (
        <div className="admin-alert error">
          <span>{error}</span>
          <button onClick={() => setError('')}>×</button>
        </div>
      )}

      <section className="admin-panel">
        <div className="admin-filter-pills">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`admin-pill ${statusFilter === tab.id ? 'active' : ''}`}
              onClick={() => {
                setStatusFilter(tab.id)
                setPage(1)
              }}
            >
              {tab.label}
              <span className="admin-pill-count">{formatNumber(statusCounts[tab.id] ?? 0)}</span>
            </button>
          ))}
        </div>

        <form className="admin-toolbar" onSubmit={handleSearch}>
          <label className="admin-search">
            <Search size={15} />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm mã đơn, tên khách, SĐT hoặc email..."
            />
            {searchInput && (
              <button
                type="button"
                className="admin-search-clear"
                onClick={() => {
                  setSearchInput('')
                  setKeyword('')
                  setPage(1)
                }}
              >
                <X size={12} />
              </button>
            )}
          </label>

          <select
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Lọc thanh toán"
          >
            <option value="all">Mọi thanh toán</option>
            <option value="unpaid">Chưa thanh toán</option>
            <option value="paid">Đã thanh toán</option>
            <option value="refunded">Đã hoàn tiền</option>
          </select>

          <div className="admin-date-range">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value)
                setPage(1)
              }}
              title="Từ ngày"
            />
            <span>–</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value)
                setPage(1)
              }}
              title="Đến ngày"
            />
          </div>

          <button type="submit" className="admin-primary-button">Lọc</button>
        </form>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>MÃ ĐƠN</th>
                <th>KHÁCH HÀNG</th>
                <th>NGÀY ĐẶT</th>
                <th>SẢN PHẨM</th>
                <th>TỔNG TIỀN</th>
                <th>TRẠNG THÁI</th>
                <th>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="table-message">Đang tải danh sách đơn hàng...</td></tr>
              ) : orders.length === 0 ? (
                <tr><td colSpan="7" className="table-message">Không tìm thấy đơn hàng phù hợp.</td></tr>
              ) : (
                orders.map((order) => {
                  const st = ORDER_STATUS_META[order.status] || { label: order.status, badge: 'muted' }
                  const pay = PAYMENT_STATUS_META[order.payment_status] || { label: order.payment_status, badge: 'muted' }
                  const disabled = busyId === order.order_id
                  return (
                    <tr key={order.order_id}>
                      <td>
                        <b>ĐH-{String(order.order_id).padStart(5, '0')}</b>
                        <small>{order.payment_method}</small>
                      </td>
                      <td>
                        <b>{order.shipping_name || order.customer_name}</b>
                        <small>{order.shipping_phone} · {order.customer_email}</small>
                      </td>
                      <td>{formatDateTime(order.created_at)}</td>
                      <td>
                        <b>{order.total_quantity}</b> sp
                        <small>{order.item_count} dòng hàng</small>
                      </td>
                      <td>
                        <b>{formatCurrency(order.total_amount)}</b>
                        <small>
                          <span className={`admin-badge ${pay.badge}`} style={{ padding: '2px 7px', fontSize: 10 }}>
                            {pay.label}
                          </span>
                        </small>
                      </td>
                      <td>
                        <span className={`admin-badge ${st.badge}`}>{st.label}</span>
                      </td>
                      <td>
                        <div className="table-actions">
                          {order.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                className="admin-success-button btn-xs"
                                disabled={disabled}
                                onClick={() => quickTransition(order, 'confirmed', 'Quản trị viên đã xác nhận đơn hàng')}
                              >
                                <Check size={12} /> Xác nhận
                              </button>
                              <button
                                type="button"
                                className="admin-danger-button btn-xs"
                                disabled={disabled}
                                onClick={() => {
                                  setRejectTarget(order)
                                  setRejectReason('')
                                }}
                              >
                                <XCircle size={12} /> Từ chối
                              </button>
                            </>
                          )}
                          {order.status === 'confirmed' && (
                            <button
                              type="button"
                              className="admin-outline-button btn-xs"
                              disabled={disabled}
                              onClick={() => quickTransition(order, 'shipping', 'Đã bàn giao vận chuyển')}
                            >
                              <Truck size={12} /> Giao hàng
                            </button>
                          )}
                          {order.status === 'shipping' && (
                            <button
                              type="button"
                              className="admin-success-button btn-xs"
                              disabled={disabled}
                              onClick={() => quickTransition(order, 'delivered', 'Giao hàng thành công')}
                            >
                              <Check size={12} /> Đã giao
                            </button>
                          )}
                          <button type="button" onClick={() => openDetail(order.order_id)} disabled={loadingDetail}>
                            <Eye size={13} style={{ verticalAlign: 'text-bottom' }} /> Chi tiết
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <AdminPagination
          page={page}
          limit={limit}
          total={total}
          label="đơn hàng"
          pageSizeOptions={[20, 50, 100, 200]}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next)
            setPage(1)
          }}
        />
      </section>

      {/* MODAL TỪ CHỐI ĐƠN HÀNG */}
      {rejectTarget && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => e.target === e.currentTarget && setRejectTarget(null)}
        >
          <form className="admin-modal" onSubmit={submitReject}>
            <div className="admin-modal-heading">
              <div>
                <p className="admin-eyebrow">XỬ LÝ ĐƠN HÀNG</p>
                <h2>Từ chối đơn ĐH-{String(rejectTarget.order_id).padStart(5, '0')}</h2>
              </div>
              <button type="button" className="modal-close" onClick={() => setRejectTarget(null)}>×</button>
            </div>
            <p className="admin-form-hint">
              Khi từ chối/hủy đơn hàng, hệ thống sẽ tự động hoàn lại số lượng tồn kho cho các biến thể trong đơn.
            </p>
            <label>
              Lý do từ chối
              <textarea
                rows="3"
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="VD: Sản phẩm tạm hết hàng, không liên hệ được người nhận..."
              />
            </label>
            <div className="admin-modal-actions">
              <button type="button" className="admin-outline-button" onClick={() => setRejectTarget(null)}>Hủy</button>
              <button className="admin-danger-button" disabled={saving}>
                {saving ? 'Đang xử lý...' : 'Xác nhận từ chối đơn'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL CHI TIẾT ĐƠN HÀNG */}
      {selectedOrder && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => e.target === e.currentTarget && setSelectedOrder(null)}
        >
          <div className="admin-modal wide">
            <div className="admin-modal-heading">
              <div>
                <p className="admin-eyebrow">CHI TIẾT ĐƠN HÀNG</p>
                <h2>Đơn hàng ĐH-{String(selectedOrder.order_id).padStart(5, '0')}</h2>
                <p className="admin-subtitle">Đặt lúc {formatDateTime(selectedOrder.created_at)}</p>
              </div>
              <button type="button" className="modal-close" onClick={() => setSelectedOrder(null)}>×</button>
            </div>

            <div className="admin-detail-grid">
              <div className="admin-detail-box">
                <div><b>Người nhận:</b> {selectedOrder.shipping_name}</div>
                <div><b>Số điện thoại:</b> {selectedOrder.shipping_phone}</div>
                <div><b>Địa chỉ:</b> {selectedOrder.shipping_address}</div>
                {selectedOrder.note && <div><b>Ghi chú khách:</b> {selectedOrder.note}</div>}
              </div>
              <div className="admin-detail-box">
                <div>
                  <b>Trạng thái:</b>{' '}
                  <span className={`admin-badge ${(ORDER_STATUS_META[selectedOrder.status] || {}).badge || 'muted'}`}>
                    {(ORDER_STATUS_META[selectedOrder.status] || {}).label || selectedOrder.status}
                  </span>
                </div>
                <div><b>Thanh toán:</b> {selectedOrder.payment_method} ({(PAYMENT_STATUS_META[selectedOrder.payment_status] || {}).label || selectedOrder.payment_status})</div>
                <div><b>Phí vận chuyển:</b> {formatCurrency(selectedOrder.shipping_fee)}</div>
                <div><b>Tổng thanh toán:</b> <span style={{ color: '#a85668', fontWeight: 700 }}>{formatCurrency(selectedOrder.total_amount)}</span></div>
              </div>
            </div>

            <div className="admin-table-wrap" style={{ border: '1px solid #f0e6e8', borderRadius: 10, marginBottom: 16 }}>
              <table className="admin-table admin-table-compact">
                <thead>
                  <tr>
                    <th>SẢN PHẨM</th>
                    <th>BIẾN THỂ</th>
                    <th>SL</th>
                    <th style={{ textAlign: 'right' }}>ĐƠN GIÁ</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedOrder.items || []).map((item) => (
                    <tr key={item.order_item_id}>
                      <td><b>{item.product_name}</b></td>
                      <td>{item.variant_info}</td>
                      <td>{item.quantity}</td>
                      <td style={{ textAlign: 'right' }}>{formatCurrency(item.unit_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {(ALLOWED_NEXT_STATUS[selectedOrder.status] || []).length > 0 && (
              <form onSubmit={submitDetailStatus} className="admin-detail-box" style={{ marginBottom: 16 }}>
                <b style={{ marginBottom: 4 }}>Cập nhật trạng thái đơn hàng</b>
                <div className="admin-form-row">
                  <label style={{ marginBottom: 0 }}>
                    Trạng thái tiếp theo
                    <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                      {(ALLOWED_NEXT_STATUS[selectedOrder.status] || []).map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </label>
                  <label style={{ marginBottom: 0 }}>
                    Ghi chú xử lý
                    <input
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="Nhập lý do hoặc thông tin giao vận..."
                    />
                  </label>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                  <button type="submit" className="admin-primary-button" disabled={saving}>
                    {saving ? 'Đang lưu...' : 'Cập nhật trạng thái'}
                  </button>
                </div>
              </form>
            )}

            {selectedOrder.status_history?.length > 0 && (
              <div className="admin-detail-box">
                <b>Lịch sử xử lý</b>
                <ul style={{ margin: '4px 0 0', paddingLeft: 18, display: 'grid', gap: 4 }}>
                  {selectedOrder.status_history.map((h) => (
                    <li key={h.history_id}>
                      <span>{(ORDER_STATUS_META[h.old_status] || {}).label || 'Khởi tạo'}</span>
                      {' → '}
                      <b>{(ORDER_STATUS_META[h.new_status] || {}).label || h.new_status}</b>
                      {h.note ? ` (${h.note})` : ''} · <small style={{ color: '#8f7f82' }}>{formatDateTime(h.created_at)}</small>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
