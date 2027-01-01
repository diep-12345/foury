import { useCallback, useEffect, useState } from 'react'
import { Check, Eye, RefreshCw, Search, X, XCircle } from 'lucide-react'
import {
  decideAdminReturn,
  fetchAdminReturnDetail,
  fetchAdminReturns,
  recordAdminRefund,
  updateAdminReturnStatus,
} from '../../services/admin/adminService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import {
  REFUND_STATUS_META,
  RETURN_PROCESSING_META,
  RETURN_STATUS_META,
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatTimeStamp,
} from '../../utils/adminLogMapper.js'
import AdminPagination from '../../components/admin/AdminPagination.jsx'

const NEXT_PROCESSING_STEP = {
  awaiting_pickup: { value: 'picked_up', label: 'Xác nhận đã lấy hàng hoàn' },
  picked_up: { value: 'received', label: 'Xác nhận kho đã nhận hàng' },
  received: { value: 'inspecting', label: 'Chuyển sang đang kiểm tra' },
  inspecting: { value: 'completed', label: 'Hoàn tất kiểm tra hàng hoàn' },
}

export default function AdminReturns({ initialFilter = {} }) {
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [statusCounts, setStatusCounts] = useState({
    all: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  })
  const loadStatusCounts = useCallback(async () => {
    try {
      const [allRes, pendingRes, approvedRes, rejectedRes] = await Promise.all([
        fetchAdminReturns({ page: 1, limit: 1 }),
        fetchAdminReturns({ page: 1, limit: 1, status: 'pending' }),
        fetchAdminReturns({ page: 1, limit: 1, status: 'approved' }),
        fetchAdminReturns({ page: 1, limit: 1, status: 'rejected' }),
      ])
      setStatusCounts({
        all: Number(allRes?.total ?? 0),
        pending: Number(pendingRes?.total ?? 0),
        approved: Number(approvedRes?.total ?? 0),
        rejected: Number(rejectedRes?.total ?? 0),
      })
    } catch {
      // Giữ nguyên số cũ nếu lỗi mạng
    }
  }, [])
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)

  const [statusFilter, setStatusFilter] = useState(initialFilter.status || 'all')
  const [refundFilter, setRefundFilter] = useState('all')
  const [searchInput, setSearchInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')

  // Modal chi tiết / xử lý
  const [detail, setDetail] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [saving, setSaving] = useState(false)

  const [decisionReason, setDecisionReason] = useState('')
  const [procNote, setProcNote] = useState('')
  const [refundAmount, setRefundAmount] = useState('')
  const [refundMethod, setRefundMethod] = useState('Chuyển khoản ngân hàng')
  const [refundRef, setRefundRef] = useState('')
  const [refundNote, setRefundNote] = useState('')

  // Modal từ chối nhanh
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')

  const loadReturns = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchAdminReturns({
        page,
        limit,
        status: statusFilter,
        refund_status: refundFilter,
        keyword: keyword || undefined,
        from: dateFrom || undefined,
        to: dateTo || undefined,
      })
      setRows(res?.items || [])
      setTotal(res?.total ?? 0)
      setLastUpdated(formatTimeStamp())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [page, limit, statusFilter, refundFilter, keyword, dateFrom, dateTo])

  useEffect(() => {
    loadReturns()
    loadStatusCounts()
  }, [loadReturns, loadStatusCounts])

  function handleSearch(e) {
    e.preventDefault()
    setPage(1)
    setKeyword(searchInput.trim())
  }

  async function openDetail(returnId) {
    setLoadingDetail(true)
    setError('')
    try {
      const res = await fetchAdminReturnDetail(returnId)
      setDetail(res)
      const expected = (res?.items || []).reduce(
        (sum, item) => sum + Number(item.unit_price || 0) * Number(item.quantity || 0),
        0
      )
      setRefundAmount(expected > 0 ? String(expected) : '')
      setDecisionReason('')
      setProcNote('')
      setRefundRef('')
      setRefundNote('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingDetail(false)
    }
  }

  async function handleQuickApprove(row) {
    if (!window.confirm(`Chấp nhận yêu cầu hoàn trả #${row.return_id} (Đơn #${row.order_id})?`)) return
    setBusyId(row.return_id)
    setError('')
    setNotice('')
    try {
      await decideAdminReturn(row.return_id, { decision: 'approved', reason: 'Đã duyệt yêu cầu hoàn trả' })
      setNotice(`Đã chấp nhận yêu cầu hoàn trả #${row.return_id}.`)
      await Promise.all([loadReturns(), loadStatusCounts()])
      if (detail?.return_request?.return_id === row.return_id) await openDetail(row.return_id)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function submitReject(e) {
    e.preventDefault()
    if (!rejectTarget) return
    if (!rejectReason.trim()) {
      setError('Bắt buộc nhập lý do từ chối yêu cầu hoàn trả.')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await decideAdminReturn(rejectTarget.return_id, {
        decision: 'rejected',
        reason: rejectReason.trim(),
      })
      setNotice(`Đã từ chối yêu cầu hoàn trả #${rejectTarget.return_id}.`)
      setRejectTarget(null)
      setRejectReason('')
      await Promise.all([loadReturns(), loadStatusCounts()])
      if (detail?.return_request?.return_id === rejectTarget.return_id) {
        await openDetail(rejectTarget.return_id)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDetailDecision(decision) {
    if (!detail?.return_request) return
    const id = detail.return_request.return_id
    if (decision === 'rejected' && !decisionReason.trim()) {
      setError('Vui lòng nhập lý do từ chối.')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await decideAdminReturn(id, {
        decision,
        reason: decisionReason.trim() || (decision === 'approved' ? 'Đã duyệt yêu cầu hoàn trả' : null),
      })
      setNotice(`Đã ${decision === 'approved' ? 'duyệt' : 'từ chối'} yêu cầu hoàn trả #${id}.`)
      await loadReturns([loadReturns(), loadStatusCounts()])
      await openDetail(id)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleAdvanceProcessing(nextVal) {
    if (!detail?.return_request) return
    const id = detail.return_request.return_id
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await updateAdminReturnStatus(id, { status: nextVal, note: procNote.trim() || null })
      const meta = RETURN_PROCESSING_META[nextVal]
      setNotice(`Đã cập nhật tiến độ hoàn trả #${id} sang "${meta?.label || nextVal}".`)
      await loadReturns([loadReturns(), loadStatusCounts()])
      await openDetail(id)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleRefund(e) {
    e.preventDefault()
    if (!detail?.return_request) return
    const id = detail.return_request.return_id
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await recordAdminRefund(id, {
        amount: Number(refundAmount),
        method: refundMethod.trim(),
        reference: refundRef.trim() || null,
        note: refundNote.trim() || null,
      })
      setNotice(`Đã ghi nhận hoàn tiền ${formatCurrency(refundAmount)} cho yêu cầu #${id}.`)
      await loadReturns([loadReturns(), loadStatusCounts()])
      await openDetail(id)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const req = detail?.return_request
  const nextStep = req ? NEXT_PROCESSING_STEP[req.processing_status] : null

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">QUẢN LÝ CỬA HÀNG</p>
          <h1>Hoàn trả &amp; Hoàn tiền</h1>
          <p className="admin-subtitle">
            Danh sách yêu cầu hoàn trả mới nhất · Duyệt, từ chối, theo dõi thu hồi và ghi nhận hoàn tiền.
          </p>
        </div>
        <div className="admin-heading-actions">
          {lastUpdated && <span className="admin-updated-at">Cập nhật lúc {lastUpdated}</span>}
          <button
            type="button"
            className="admin-outline-button"
            onClick={() => {
              loadReturns()
              loadStatusCounts()
            }}
            disabled={loading}
          >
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
          {[
            { id: 'all', label: 'Tất cả' },
            { id: 'pending', label: 'Chờ duyệt' },
            { id: 'approved', label: 'Đã chấp nhận' },
            { id: 'rejected', label: 'Đã từ chối' },
          ].map((tab) => (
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
              placeholder="Tìm mã hoàn trả, mã đơn, lý do, tên khách..."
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
            value={refundFilter}
            onChange={(e) => {
              setRefundFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Lọc trạng thái hoàn tiền"
          >
            <option value="all">Mọi trạng thái hoàn tiền</option>
            <option value="not_refunded">Chưa hoàn tiền</option>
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
            />
            <span>–</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value)
                setPage(1)
              }}
            />
          </div>

          <button type="submit" className="admin-primary-button">Lọc</button>
        </form>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>MÃ YÊU CẦU</th>
                <th>KHÁCH HÀNG</th>
                <th>LÝ DO HOÀN TRẢ</th>
                <th>GIÁ TRỊ HOÀN</th>
                <th>TRẠNG THÁI</th>
                <th>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" className="table-message">Đang tải danh sách hoàn trả...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan="6" className="table-message">Không tìm thấy yêu cầu hoàn trả phù hợp.</td></tr>
              ) : (
                rows.map((row) => {
                  const st = RETURN_STATUS_META[row.status] || { label: row.status, badge: 'muted' }
                  const proc = RETURN_PROCESSING_META[row.processing_status] || { label: row.processing_status, badge: 'muted' }
                  const ref = REFUND_STATUS_META[row.refund_status] || { label: row.refund_status, badge: 'muted' }
                  const disabled = busyId === row.return_id
                  return (
                    <tr key={row.return_id}>
                      <td>
                        <b>HT-{String(row.return_id).padStart(4, '0')}</b>
                        <small>Đơn #{row.order_id} · {formatDateTime(row.created_at)}</small>
                      </td>
                      <td>
                        <b>{row.customer_name}</b>
                        <small>{row.customer_phone || '—'}</small>
                      </td>
                      <td>
                        <b>{row.reason}</b>
                        <small>{row.item_count} mặt hàng</small>
                      </td>
                      <td>
                        <b>{formatCurrency(row.refund_amount ?? row.expected_refund)}</b>
                        <small>
                          <span className={`admin-badge ${ref.badge}`} style={{ padding: '2px 7px', fontSize: 10 }}>
                            {ref.label}
                          </span>
                        </small>
                      </td>
                      <td>
                        <span className={`admin-badge ${st.badge}`}>{st.label}</span>
                        {row.status === 'approved' && (
                          <small style={{ marginTop: 4 }}>{proc.label}</small>
                        )}
                      </td>
                      <td>
                        <div className="table-actions">
                          {row.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                className="admin-success-button btn-xs"
                                disabled={disabled}
                                onClick={() => handleQuickApprove(row)}
                              >
                                <Check size={12} /> Chấp nhận
                              </button>
                              <button
                                type="button"
                                className="admin-danger-button btn-xs"
                                disabled={disabled}
                                onClick={() => {
                                  setRejectTarget(row)
                                  setRejectReason('')
                                }}
                              >
                                <XCircle size={12} /> Từ chối
                              </button>
                            </>
                          )}
                          <button type="button" onClick={() => openDetail(row.return_id)} disabled={loadingDetail}>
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
          label="yêu cầu hoàn trả"
          pageSizeOptions={[20, 50, 100, 200]}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next)
            setPage(1)
          }}
        />
      </section>

      {/* MODAL TỪ CHỐI NHANH */}
      {rejectTarget && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => e.target === e.currentTarget && setRejectTarget(null)}
        >
          <form className="admin-modal" onSubmit={submitReject}>
            <div className="admin-modal-heading">
              <div>
                <p className="admin-eyebrow">PHÊ DUYỆT HOÀN TRẢ</p>
                <h2>Từ chối yêu cầu HT-{String(rejectTarget.return_id).padStart(4, '0')}</h2>
              </div>
              <button type="button" className="modal-close" onClick={() => setRejectTarget(null)}>×</button>
            </div>
            <label>
              Lý do từ chối (bắt buộc)
              <textarea
                rows="3"
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="VD: Sản phẩm đã qua sử dụng, không đủ bằng chứng lỗi..."
              />
            </label>
            <div className="admin-modal-actions">
              <button type="button" className="admin-outline-button" onClick={() => setRejectTarget(null)}>Hủy</button>
              <button className="admin-danger-button" disabled={saving}>
                {saving ? 'Đang xử lý...' : 'Xác nhận từ chối'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL CHI TIẾT / XỬ LÝ HOÀN TRẢ */}
      {req && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => e.target === e.currentTarget && setDetail(null)}
        >
          <div className="admin-modal wide">
            <div className="admin-modal-heading">
              <div>
                <p className="admin-eyebrow">CHI TIẾT HOÀN TRẢ</p>
                <h2>Yêu cầu HT-{String(req.return_id).padStart(4, '0')} (Đơn #{req.order_id})</h2>
                <p className="admin-subtitle">Gửi lúc {formatDateTime(req.created_at)}</p>
              </div>
              <button type="button" className="modal-close" onClick={() => setDetail(null)}>×</button>
            </div>

            <div className="admin-detail-grid">
              <div className="admin-detail-box">
                <div><b>Lý do:</b> {req.reason}</div>
                {req.description && <div><b>Mô tả:</b> {req.description}</div>}
                {req.decision_reason && <div><b>Phản hồi xử lý:</b> {req.decision_reason}</div>}
              </div>
              <div className="admin-detail-box">
                <div>
                  <b>Phê duyệt:</b>{' '}
                  <span className={`admin-badge ${(RETURN_STATUS_META[req.status] || {}).badge || 'muted'}`}>
                    {(RETURN_STATUS_META[req.status] || {}).label || req.status}
                  </span>
                </div>
                <div>
                  <b>Thu hồi hàng:</b>{' '}
                  <span className={`admin-badge ${(RETURN_PROCESSING_META[req.processing_status] || {}).badge || 'muted'}`}>
                    {(RETURN_PROCESSING_META[req.processing_status] || {}).label || req.processing_status}
                  </span>
                </div>
                <div>
                  <b>Hoàn tiền:</b>{' '}
                  <span className={`admin-badge ${(REFUND_STATUS_META[req.refund_status] || {}).badge || 'muted'}`}>
                    {(REFUND_STATUS_META[req.refund_status] || {}).label || req.refund_status}
                  </span>
                </div>
              </div>
            </div>

            <div className="admin-table-wrap" style={{ border: '1px solid #f0e6e8', borderRadius: 10, marginBottom: 16 }}>
              <table className="admin-table admin-table-compact">
                <thead>
                  <tr>
                    <th>SẢN PHẨM HOÀN</th>
                    <th>BIẾN THỂ</th>
                    <th>SL</th>
                    <th style={{ textAlign: 'right' }}>ĐƠN GIÁ</th>
                  </tr>
                </thead>
                <tbody>
                  {(detail.items || []).map((item) => (
                    <tr key={item.return_item_id}>
                      <td><b>{item.product_name || `Mục đơn #${item.order_item_id}`}</b></td>
                      <td>{item.variant_info || '—'}</td>
                      <td>{item.quantity}</td>
                      <td style={{ textAlign: 'right' }}>{formatCurrency(item.unit_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {detail.images?.length > 0 && (
              <div className="admin-detail-box" style={{ marginBottom: 16 }}>
                <b>Ảnh minh chứng từ khách hàng</b>
                <div className="admin-thumb-strip">
                  {detail.images.map((im) => (
                    <a key={im.image_id} href={resolveMediaUrl(im.image_url)} target="_blank" rel="noreferrer">
                      <img src={resolveMediaUrl(im.image_url)} alt="Minh chứng hoàn trả" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {req.status === 'pending' && (
              <div className="admin-detail-box" style={{ marginBottom: 16 }}>
                <b>1. Phê duyệt yêu cầu hoàn trả</b>
                <label style={{ marginBottom: 6 }}>
                  Phản hồi / Lý do (bắt buộc nếu từ chối)
                  <input
                    value={decisionReason}
                    onChange={(e) => setDecisionReason(e.target.value)}
                    placeholder="Nhập ghi chú phê duyệt hoặc lý do từ chối..."
                  />
                </label>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="admin-success-button" disabled={saving} onClick={() => handleDetailDecision('approved')}>
                    <Check size={14} /> Chấp nhận hoàn trả
                  </button>
                  <button type="button" className="admin-danger-button" disabled={saving} onClick={() => handleDetailDecision('rejected')}>
                    <XCircle size={14} /> Từ chối yêu cầu
                  </button>
                </div>
              </div>
            )}

            {req.status === 'approved' && nextStep && (
              <div className="admin-detail-box" style={{ marginBottom: 16 }}>
                <b>2. Cập nhật tiến độ thu hồi</b>
                <label style={{ marginBottom: 6 }}>
                  Ghi chú kho / vận chuyển
                  <input
                    value={procNote}
                    onChange={(e) => setProcNote(e.target.value)}
                    placeholder="Nhập ghi chú kiểm tra..."
                  />
                </label>
                <button
                  type="button"
                  className="admin-primary-button"
                  disabled={saving}
                  onClick={() => handleAdvanceProcessing(nextStep.value)}
                  style={{ width: 'fit-content' }}
                >
                  {nextStep.label}
                </button>
              </div>
            )}

            {req.status === 'approved' && req.processing_status === 'completed' && req.refund_status !== 'refunded' && (
              <form onSubmit={handleRefund} className="admin-detail-box" style={{ marginBottom: 16 }}>
                <b>3. Ghi nhận hoàn tiền</b>
                <div className="admin-form-row">
                  <label style={{ marginBottom: 0 }}>
                    Số tiền hoàn (VNĐ)
                    <input required type="number" min="1" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} />
                  </label>
                  <label style={{ marginBottom: 0 }}>
                    Phương thức hoàn tiền
                    <input required value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)} />
                  </label>
                </div>
                <div className="admin-form-row">
                  <label style={{ marginBottom: 0 }}>
                    Mã giao dịch tham chiếu
                    <input value={refundRef} onChange={(e) => setRefundRef(e.target.value)} placeholder="Mã giao dịch..." />
                  </label>
                  <label style={{ marginBottom: 0 }}>
                    Ghi chú
                    <input value={refundNote} onChange={(e) => setRefundNote(e.target.value)} />
                  </label>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                  <button type="submit" className="admin-primary-button" disabled={saving}>
                    {saving ? 'Đang lưu...' : 'Xác nhận đã hoàn tiền'}
                  </button>
                </div>
              </form>
            )}

            {detail.status_history?.length > 0 && (
              <div className="admin-detail-box">
                <b>Lịch sử xử lý</b>
                <ul style={{ margin: '4px 0 0', paddingLeft: 18, display: 'grid', gap: 4 }}>
                  {detail.status_history.map((h) => (
                    <li key={h.history_id}>
                      <b>{h.status_type === 'decision' ? 'Phê duyệt' : 'Thu hồi'}:</b>{' '}
                      {(RETURN_STATUS_META[h.new_status] || RETURN_PROCESSING_META[h.new_status] || {}).label || h.new_status}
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
