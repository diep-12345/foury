import { useEffect, useState } from 'react'
import { fetchAdminLogs } from '../../services/admin/adminService.js'

const formatTime = (iso) => (!iso ? '—' : new Date(iso).toLocaleString('vi-VN'))

export default function AdminLogs() {
  const [logs, setLogs] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const limit = 20

  const [actionFilter, setActionFilter] = useState('')
  const [actorFilter, setActorFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load(targetPage = page) {
    setLoading(true); setError('')
    try {
      const res = await fetchAdminLogs({
        page: targetPage,
        limit,
        action: actionFilter.trim() || undefined,
        actor_id: actorFilter ? Number(actorFilter) : undefined,
      })
      setLogs(res?.items || [])
      setTotal(res?.total ?? 0)
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  useEffect(() => { load(page) }, [page])

  function handleFilter(e) { e.preventDefault(); setPage(1); load(1) }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div><p className="admin-eyebrow">HỆ THỐNG</p><h1>Nhật ký quản trị</h1><p className="admin-subtitle">Lịch sử các thao tác thay đổi dữ liệu của quản trị viên.</p></div>
        <button className="admin-outline-button" onClick={() => load(page)}>↻ Làm mới</button>
      </div>
      {error && <div className="admin-alert error">{error}</div>}
      <section className="admin-panel">
        <form className="admin-toolbar" onSubmit={handleFilter}>
          <label className="admin-search">⌕ <input value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} placeholder="Lọc theo hành động (VD: update_order_status)..." /></label>
          <input type="number" min="1" value={actorFilter} onChange={(e) => setActorFilter(e.target.value)} placeholder="Admin ID..." style={{ width: '130px' }} />
          <button type="submit" className="admin-primary-button">Lọc</button>
        </form>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>MÃ LOG</th><th>ADMIN ID</th><th>HÀNH ĐỘNG</th><th>BẢNG DỮ LIỆU</th><th>ĐỐI TƯỢNG ID</th><th>THỜI GIAN</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan="6" className="table-message">Đang tải nhật ký...</td></tr> : logs.length === 0 ? <tr><td colSpan="6" className="table-message">Không có dữ liệu nhật ký.</td></tr> : logs.map((log) => (
                <tr key={log.log_id}>
                  <td>#{log.log_id}</td>
                  <td>Admin #{log.admin_id}</td>
                  <td><code>{log.action}</code></td>
                  <td>{log.target_table || '—'}</td>
                  <td>{log.target_id != null ? `#${log.target_id}` : '—'}</td>
                  <td>{formatTime(log.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="admin-table-foot" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Trang {page} / {totalPages} (Tổng {total} bản ghi)</span>
          <div className="table-actions">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Trước</button>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Sau →</button>
          </div>
        </div>
      </section>
    </div>
  )
}