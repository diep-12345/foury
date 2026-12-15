import { useState } from 'react'
import {
  decideAdminReturn,
  fetchAdminReturnDetail,
  recordAdminRefund,
  updateAdminReturnStatus,
} from '../../services/admin/adminService.js'

const PROCESSING_STATUSES = [
  { value: 'awaiting_pickup', label: 'Chờ lấy hàng (awaiting_pickup)' },
  { value: 'picked_up', label: 'Đã lấy hàng (picked_up)' },
  { value: 'received', label: 'Kho đã nhận (received)' },
  { value: 'inspecting', label: 'Đang kiểm tra (inspecting)' },
  { value: 'completed', label: 'Hoàn tất xử lý (completed)' },
]

const money = (value) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(Number(value || 0))

export default function AdminReturns() {
  const [returnIdInput, setReturnIdInput] = useState('')
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [decision, setDecision] = useState('approved')
  const [decisionReason, setDecisionReason] = useState('')

  const [procStatus, setProcStatus] = useState('awaiting_pickup')
  const [procNote, setProcNote] = useState('')

  const [refundAmount, setRefundAmount] = useState('')
  const [refundMethod, setRefundMethod] = useState('Chuyển khoản ngân hàng')
  const [refundRef, setRefundRef] = useState('')
  const [refundNote, setRefundNote] = useState('')

  async function loadDetail(id) {
    setLoading(true); setError('')
    try { setDetail(await fetchAdminReturnDetail(id)) } catch (err) { setDetail(null); setError(err.message) } finally { setLoading(false) }
  }

  function handleLookup(e) {
    e.preventDefault()
    setNotice('')
    const id = Number(returnIdInput)
    if (!Number.isInteger(id) || id <= 0) { setError('Vui lòng nhập mã yêu cầu hoàn trả hợp lệ.'); return }
    loadDetail(id)
  }

  async function handleDecision(e) {
    e.preventDefault()
    const id = detail.return_request.return_id
    setSaving(true); setError(''); setNotice('')
    try {
      await decideAdminReturn(id, { decision, reason: decisionReason.trim() || null })
      setNotice(`Đã ${decision === 'approved' ? 'duyệt' : 'từ chối'} yêu cầu hoàn trả #${id}.`)
      setDecisionReason('')
      await loadDetail(id)
    } catch (err) { setError(err.message) } finally { setSaving(false) }
  }

  async function handleProcessing(e) {
    e.preventDefault()
    const id = detail.return_request.return_id
    setSaving(true); setError(''); setNotice('')
    try {
      await updateAdminReturnStatus(id, { status: procStatus, note: procNote.trim() || null })
      setNotice(`Đã cập nhật tiến độ thu hồi sang "${procStatus}".`)
      setProcNote('')
      await loadDetail(id)
    } catch (err) { setError(err.message) } finally { setSaving(false) }
  }

  async function handleRefund(e) {
    e.preventDefault()
    const id = detail.return_request.return_id
    if (Number(refundAmount) <= 0) { setError('Số tiền hoàn phải lớn hơn 0.'); return }
    setSaving(true); setError(''); setNotice('')
    try {
      await recordAdminRefund(id, {
        amount: Number(refundAmount),
        method: refundMethod.trim(),
        reference: refundRef.trim() || null,
        note: refundNote.trim() || null,
      })
      setNotice(`Đã ghi nhận hoàn tiền ${money(refundAmount)} cho yêu cầu #${id}.`)
      setRefundAmount(''); setRefundRef(''); setRefundNote('')
      await loadDetail(id)
    } catch (err) { setError(err.message) } finally { setSaving(false) }
  }

  const req = detail?.return_request

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">QUẢN LÝ CỬA HÀNG</p>
          <h1>Hoàn trả & Hoàn tiền</h1>
          <p className="admin-subtitle">Tra cứu, phê duyệt yêu cầu hoàn trả, cập nhật thu hồi và ghi nhận hoàn tiền.</p>
        </div>
      </div>

      {notice && <div className="admin-alert success">{notice}<button onClick={() => setNotice('')}>×</button></div>}
      {error && <div className="admin-alert error">{error}<button onClick={() => setError('')}>×</button></div>}

      <section className="admin-panel">
        <form className="admin-toolbar" onSubmit={handleLookup}>
          <label className="admin-search">
            ⌕{' '}
            <input type="number" min="1" value={returnIdInput} onChange={(e) => setReturnIdInput(e.target.value)} placeholder="Nhập mã yêu cầu hoàn trả (return_id)..." />
          </label>
          <button type="submit" className="admin-primary-button" disabled={loading}>
            {loading ? 'Đang tải...' : 'Tra cứu hoàn trả'}
          </button>
        </form>
      </section>

      {req && (
        <>
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Yêu cầu hoàn trả #{req.return_id} (Đơn #{req.order_id})</h2>
                <p>Lý do: <b>{req.reason}</b> {req.description ? `— ${req.description}` : ''}</p>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <span className="admin-badge warning">Duyệt: {req.status}</span>
                <span className="admin-badge muted">Xử lý: {req.processing_status}</span>
                <span className="admin-badge success">Hoàn tiền: {req.refund_status}</span>
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr><th>SẢN PHẨM HOÀN</th><th>BIẾN THỂ</th><th>SỐ LƯỢNG</th><th>ĐƠN GIÁ</th></tr></thead>
                <tbody>
                  {(detail.items || []).map((item) => (
                    <tr key={item.return_item_id}>
                      <td><b>{item.product_name || `OrderItem #${item.order_item_id}`}</b></td>
                      <td>{item.variant_info || '—'}</td>
                      <td>{item.quantity}</td>
                      <td>{money(item.unit_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="admin-dashboard-grid">
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>1. Phê duyệt yêu cầu</h2></div></div>
              <form onSubmit={handleDecision} style={{ padding: '0 20px 20px', display: 'grid', gap: '10px' }}>
                <label>Quyết định
                  <select value={decision} onChange={(e) => setDecision(e.target.value)}>
                    <option value="approved">Chấp nhận hoàn trả (approved)</option>
                    <option value="rejected">Từ chối hoàn trả (rejected)</option>
                  </select>
                </label>
                <label>Lý do / Phản hồi<input value={decisionReason} onChange={(e) => setDecisionReason(e.target.value)} placeholder="Nhập lý do..." /></label>
                <button className="admin-primary-button" disabled={saving}>Xác nhận quyết định</button>
              </form>

              <div className="admin-panel-heading"><div><h2>2. Tiến độ thu hồi hàng</h2></div></div>
              <form onSubmit={handleProcessing} style={{ padding: '0 20px 20px', display: 'grid', gap: '10px' }}>
                <label>Trạng thái xử lý
                  <select value={procStatus} onChange={(e) => setProcStatus(e.target.value)}>
                    {PROCESSING_STATUSES.map((st) => <option key={st.value} value={st.value}>{st.label}</option>)}
                  </select>
                </label>
                <label>Ghi chú kho / vận chuyển<input value={procNote} onChange={(e) => setProcNote(e.target.value)} placeholder="Ghi chú kiểm hàng..." /></label>
                <button className="admin-outline-button" disabled={saving}>Cập nhật tiến độ</button>
              </form>
            </section>

            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>3. Ghi nhận hoàn tiền</h2></div></div>
              <form onSubmit={handleRefund} style={{ padding: '0 20px 20px', display: 'grid', gap: '10px' }}>
                <label>Số tiền hoàn (VNĐ)<input required type="number" min="1" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} placeholder="VD: 350000" /></label>
                <label>Phương thức hoàn tiền<input required value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)} /></label>
                <label>Mã giao dịch tham chiếu<input value={refundRef} onChange={(e) => setRefundRef(e.target.value)} placeholder="Mã giao dịch ngân hàng / ví..." /></label>
                <label>Ghi chú hoàn tiền<input value={refundNote} onChange={(e) => setRefundNote(e.target.value)} /></label>
                <button className="admin-primary-button" disabled={saving}>Ghi nhận hoàn tiền</button>
              </form>
            </section>
          </div>
        </>
      )}
    </div>
  )
}