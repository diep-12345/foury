import React, { useEffect, useState } from 'react'
import { getAdminUsers, updateUserRole } from '../../services/admin/userService.js'

export default function Users() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  const [keyword, setKeyword] = useState('')

  async function loadUsers() {
    setLoading(true); setError('')
    try { setUsers(await getAdminUsers({ skip: 0, limit: 100 })) }
    catch (err) { setError(err.message || 'Không tải được danh sách người dùng.') }
    finally { setLoading(false) }
  }
  useEffect(() => { loadUsers() }, [])

  async function handleRoleChange(user, role) {
    setBusyId(user.user_id); setError('')
    try {
      const updated = await updateUserRole(user.user_id, role)
      setUsers((rows) => rows.map((row) => row.user_id === updated.user_id ? updated : row))
    } catch (err) { setError(err.message || 'Không thể cập nhật quyền.') }
    finally { setBusyId(null) }
  }

  const visible = users.filter((u) => `${u.full_name} ${u.email} ${u.phone}`.toLowerCase().includes(keyword.toLowerCase()))
  return <section className="admin-data-page">
    <div className="page-heading"><div><h2>Quản lý người dùng</h2><p>Danh sách tài khoản lấy từ API quản trị.</p></div><button className="secondary-button" onClick={loadUsers}>Tải lại</button></div>
    {error && <div className="admin-alert admin-alert-error">{error}</div>}
    <input className="admin-search" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Tìm theo tên, email hoặc số điện thoại" />
    {loading ? <p className="admin-loading">Đang tải người dùng...</p> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>ID</th><th>Họ tên</th><th>Email</th><th>Số điện thoại</th><th>Vai trò</th><th>Cập nhật quyền</th></tr></thead><tbody>
      {visible.map((user) => <tr key={user.user_id}><td>{user.user_id}</td><td>{user.full_name}</td><td>{user.email}</td><td>{user.phone}</td><td>{user.role}</td><td><select value={user.role} disabled={busyId === user.user_id} onChange={(e) => handleRoleChange(user, e.target.value)}><option value="user">Người dùng</option><option value="admin">Quản trị viên</option></select></td></tr>)}
      {!visible.length && <tr><td colSpan="6">Không có tài khoản phù hợp.</td></tr>}
    </tbody></table></div>}
  </section>
}
