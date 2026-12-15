import { useEffect, useState } from 'react'
import { fetchAdminCategories } from '../../services/admin/adminService.js'

export default function AdminCategories() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true); setError('')
    try { setRows(await fetchAdminCategories()) } catch (err) { setError(err.message) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div><p className="admin-eyebrow">QUẢN LÝ CỬA HÀNG</p><h1>Danh mục</h1><p className="admin-subtitle">Danh sách các danh mục sản phẩm đang được cung cấp bởi Backend.</p></div>
        <button className="admin-outline-button" onClick={load}>↻ Làm mới</button>
      </div>
      {error && <div className="admin-alert error">{error}</div>}
      <section className="admin-panel">
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>MÃ</th><th>TÊN DANH MỤC</th><th>SLUG</th><th>TRẠNG THÁI</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan="4" className="table-message">Đang tải danh mục...</td></tr> : rows.length ? rows.map((row) => (
                <tr key={row.category_id}>
                  <td>#{row.category_id}</td>
                  <td><b>{row.name}</b></td>
                  <td>{row.slug}</td>
                  <td><span className={`admin-badge ${row.is_active ? 'success' : 'muted'}`}>{row.is_active ? 'Đang hoạt động' : 'Đã ẩn'}</span></td>
                </tr>
              )) : <tr><td colSpan="4" className="table-message">Chưa có danh mục để hiển thị.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="admin-table-foot">Backend hiện chỉ cung cấp API đọc danh mục; chưa hỗ trợ thêm, sửa hoặc xóa.</div>
      </section>
    </div>
  )
}