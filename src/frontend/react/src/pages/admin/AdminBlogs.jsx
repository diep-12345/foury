import { useEffect, useState } from 'react'
import { createAdminBlog, deleteAdminBlog, fetchAdminBlogs, updateAdminBlog } from '../../services/admin/adminService.js'

const emptyForm = { title: '', content: '', coverImageFile: null, removeCoverImage: false }

export default function AdminBlogs() {
  const [blogs, setBlogs] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const limit = 10

  const [keyword, setKeyword] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  async function load(targetPage = page, targetKeyword = keyword) {
    setLoading(true); setError('')
    try {
      const res = await fetchAdminBlogs({ page: targetPage, limit, keyword: targetKeyword })
      setBlogs(res?.items || [])
      setTotal(res?.total ?? 0)
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  useEffect(() => { load(page, keyword) }, [page, keyword])

  function handleSearch(e) { e.preventDefault(); setPage(1); setKeyword(searchInput.trim()) }
  function openCreate() { setEditing(null); setForm(emptyForm); setModalOpen(true) }
  function openEdit(blog) {
    setEditing(blog)
    setForm({ title: blog.title || '', content: blog.content || '', coverImageFile: null, removeCoverImage: false })
    setModalOpen(true)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.title.trim() || !form.content.trim()) { setError('Vui lòng nhập đầy đủ tiêu đề và nội dung bài viết.'); return }
    setSaving(true); setError(''); setNotice('')
    try {
      if (editing) {
        await updateAdminBlog(editing.blog_id, {
          title: form.title.trim(),
          content: form.content.trim(),
          coverImageFile: form.coverImageFile,
          removeCoverImage: form.removeCoverImage,
        })
        setNotice('Đã cập nhật bài viết.')
      } else {
        await createAdminBlog({ title: form.title.trim(), content: form.content.trim(), coverImageFile: form.coverImageFile })
        setNotice('Đã đăng bài viết mới.')
      }
      setModalOpen(false)
      await load(page, keyword)
    } catch (err) { setError(err.message) } finally { setSaving(false) }
  }

  async function handleDelete(blog) {
    if (!window.confirm(`Bạn chắc chắn muốn xóa bài viết "${blog.title}"?`)) return
    setError(''); setNotice('')
    try {
      await deleteAdminBlog(blog.blog_id)
      setNotice('Đã xóa bài viết.')
      await load(page, keyword)
    } catch (err) { setError(err.message) }
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div><p className="admin-eyebrow">QUẢN LÝ NỘI DUNG</p><h1>Bài viết</h1><p className="admin-subtitle">Quản lý, chỉnh sửa và kiểm duyệt bài viết trên Soléa.</p></div>
        <button className="admin-primary-button" onClick={openCreate}>＋ Viết bài mới</button>
      </div>

      {notice && <div className="admin-alert success">{notice}<button onClick={() => setNotice('')}>×</button></div>}
      {error && <div className="admin-alert error">{error}<button onClick={() => setError('')}>×</button></div>}

      <section className="admin-panel">
        <form className="admin-toolbar" onSubmit={handleSearch}>
          <label className="admin-search">⌕ <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Tìm theo tiêu đề bài viết..." /></label>
          <button type="submit" className="admin-outline-button">Tìm kiếm</button>
          <button type="button" className="admin-outline-button" onClick={() => { setSearchInput(''); setKeyword(''); setPage(1) }}>↻ Làm mới</button>
        </form>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>MÃ</th><th>TIÊU ĐỀ</th><th>TÁC GIẢ</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan="5" className="table-message">Đang tải danh sách bài viết...</td></tr> : blogs.length === 0 ? <tr><td colSpan="5" className="table-message">Chưa có bài viết nào.</td></tr> : blogs.map((blog) => (
                <tr key={blog.blog_id}>
                  <td>#{blog.blog_id}</td>
                  <td><b>{blog.title}</b><small style={{ display: 'block', opacity: 0.75 }}>{(blog.content || '').slice(0, 70)}...</small></td>
                  <td>{blog.author?.full_name || `User #${blog.user_id}`}</td>
                  <td><span className="admin-badge success">{blog.status || 'published'}</span></td>
                  <td><div className="table-actions"><button onClick={() => openEdit(blog)}>Sửa</button><button className="danger-link" onClick={() => handleDelete(blog)}>Xóa</button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="admin-table-foot" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Trang {page} / {totalPages} (Tổng {total} bài viết)</span>
          <div className="table-actions">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Trước</button>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Sau →</button>
          </div>
        </div>
      </section>

      {modalOpen && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setModalOpen(false)}>
          <form className="admin-modal" onSubmit={handleSubmit}>
            <div className="admin-modal-heading"><div><p className="admin-eyebrow">NỘI DUNG BÀI VIẾT</p><h2>{editing ? 'Chỉnh sửa bài viết' : 'Tạo bài viết mới'}</h2></div><button type="button" className="modal-close" onClick={() => setModalOpen(false)}>×</button></div>
            <label>Tiêu đề<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Nhập tiêu đề bài viết..." /></label>
            <label>Nội dung<textarea required rows="6" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="Nhập nội dung bài viết..." /></label>
            <label>Ảnh bìa (tùy chọn)<input type="file" accept="image/*" onChange={(e) => setForm({ ...form, coverImageFile: e.target.files?.[0] || null, removeCoverImage: false })} /></label>
            {editing?.thumbnail_url && (
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '8px' }}>
                <input type="checkbox" checked={form.removeCoverImage} onChange={(e) => setForm({ ...form, removeCoverImage: e.target.checked, coverImageFile: null })} />
                Xóa ảnh bìa hiện tại
              </label>
            )}
            <div className="admin-modal-actions">
              <button type="button" className="admin-outline-button" onClick={() => setModalOpen(false)}>Hủy</button>
              <button className="admin-primary-button" disabled={saving}>{saving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Đăng bài'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}