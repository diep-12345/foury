import { useEffect, useMemo, useState } from 'react'
import { fetchAdminUsers, updateAdminUserRole } from '../../services/admin/adminService.js'

export default function AdminUsers() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [savingId, setSavingId] = useState(null)

  async function load() {
    setLoading(true); setError('')
    try { setUsers(await fetchAdminUsers({ limit: 100 })) } catch (err) { setError(err.message) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const filtered = useMemo(
    () => users.filter((user) => `${user.full_name} ${user.email} ${user.phone}`.toLowerCase().includes(query.toLowerCase())),
    [users, query]
  )

  async function changeRole(user, role) {
    if (!window.confirm(`Thay đổi quyền của ${user.full_name} thành ${role === 'admin' ? 'Quản trị viên' : 'Người dùng'}?`)) return
    setSavingId(user.user_id)
    try {
      const updated = await updateAdminUserRole(user.user_id, role)
      setUsers((old) =>
        old.map((item) =>
          item.user_id === user.user_id ? { ...item, ...updated, role: updated?.role ?? role } : item
        )
      )
    } catch (err) { setError(err.message) } finally { setSavingId(null) }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div><p className="admin-eyebrow">QUẢN LÝ CỬA HÀNG</p><h1>Người dùng</h1><p className="admin-subtitle">Theo dõi tài khoản và quản lý vai trò truy cập.</p></div>
        <button className="admin-outline-button" onClick={load}>↻ Làm mới</button>
      </div>
      {error && <div className="admin-alert error">{error}</div>}
      <section className="admin-panel">
        <div className="admin-toolbar">
          <label className="admin-search">⌕ <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm tên, email hoặc số điện thoại..." /></label>
          <span className="admin-result-count">{filtered.length} tài khoản</span>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>NGƯỜI DÙNG</th><th>SỐ ĐIỆN THOẠI</th><th>VAI TRÒ</th><th>THAO TÁC</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan="4" className="table-message">Đang tải tài khoản...</td></tr> : filtered.length ? filtered.map((user) => (
                <tr key={user.user_id}>
                  <td><div className="user-cell"><div className="admin-avatar">{(user.full_name || 'U').charAt(0).toUpperCase()}</div><div><b>{user.full_name}</b><small>{user.email}</small></div></div></td>
                  <td>{user.phone || '—'}</td>
                  <td><span className={`admin-badge ${user.role === 'admin' ? 'pink' : 'muted'}`}>{user.role === 'admin' ? 'Quản trị viên' : 'Người dùng'}</span></td>
                  <td>
                    <select className="role-select" disabled={savingId === user.user_id} value={user.role} onChange={(e) => changeRole(user, e.target.value)}>
                      <option value="user">Người dùng</option>
                      <option value="admin">Quản trị viên</option>
                    </select>
                  </td>
                </tr>
              )) : <tr><td colSpan="4" className="table-message">Không tìm thấy tài khoản.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="admin-table-foot">Danh sách được tải từ API quản trị (tối đa 100 tài khoản).</div>
      </section>
    </div>
  )
}