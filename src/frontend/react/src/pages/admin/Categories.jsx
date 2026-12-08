import React, { useEffect, useState } from 'react'
import { getCategories } from '../../services/admin/categoryService.js'

export default function Categories() {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  async function load() {
    setLoading(true); setError('')
    try { setCategories(await getCategories({ active: false })) }
    catch (err) { setError(err.message || 'Không tải được danh mục.') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])
  return <section className="admin-data-page">
    <div className="page-heading"><div><h2>Danh mục sản phẩm</h2><p>Dữ liệu danh mục được lấy từ GET /api/categories.</p></div><button className="secondary-button" onClick={load}>Tải lại</button></div>
    <div className="admin-alert">Backend hiện chỉ hỗ trợ xem danh mục. Chức năng thêm, sửa và xóa cần được bổ sung API quản trị trước khi bật trên giao diện.</div>
    {error && <div className="admin-alert admin-alert-error">{error}</div>}
    {loading ? <p className="admin-loading">Đang tải danh mục...</p> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>ID</th><th>Tên danh mục</th><th>Slug</th><th>Trạng thái</th></tr></thead><tbody>{categories.map((item) => <tr key={item.category_id}><td>{item.category_id}</td><td>{item.name}</td><td>{item.slug}</td><td>{item.is_active ? 'Đang hoạt động' : 'Đã ẩn'}</td></tr>)}{!categories.length && <tr><td colSpan="4">Chưa có danh mục.</td></tr>}</tbody></table></div>}
  </section>
}
