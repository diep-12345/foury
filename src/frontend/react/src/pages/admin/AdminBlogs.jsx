import { useEffect, useState } from 'react'
import {
  fetchAdminBlogs,
  fetchAdminBlogAuthors,
  createAdminBlog,
  updateAdminBlogStatus,
  deleteAdminBlog,
} from '../../services/admin/adminService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'

const BLOG_STATUS_META = {
  published: { label: 'Đã duyệt', cls: 'status-active' },
  approved: { label: 'Đã duyệt', cls: 'status-active' },
  pending: { label: 'Chờ duyệt', cls: 'status-pending' },
  rejected: { label: 'Từ chối', cls: 'status-cancelled' },
  hidden: { label: 'Đang ẩn', cls: 'status-cancelled' },
}

export default function AdminBlogs({ initialFilter = {} }) {
  const [blogs, setBlogs] = useState([])
  const [authors, setAuthors] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const limit = 20

  const [queryInput, setQueryInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [authorIdFilter, setAuthorIdFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState(initialFilter.status || 'all')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [coverFile, setCoverFile] = useState(null)
  const [viewingBlog, setViewingBlog] = useState(null)


  useEffect(() => {
    fetchAdminBlogAuthors()
      .then((list) => setAuthors(Array.isArray(list) ? list : []))
      .catch(() => setAuthors([]))
  }, [])

  async function load() {
    setLoading(true)
    setError('')
    try {
      const data = await fetchAdminBlogs({
        page,
        limit,
        keyword: keyword || undefined,
        author_id: authorIdFilter || undefined,
        status: statusFilter,
        from: dateFilter || undefined,
        to: dateFilter || undefined,
      })
      setBlogs(Array.isArray(data?.items) ? data.items : [])
      setTotal(Number(data?.total || 0))
    } catch (err) {
      setError(err.message || 'Không tải được danh sách bài viết.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [page, keyword, authorIdFilter, statusFilter, dateFilter])

  async function handleCreate(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await createAdminBlog({
        title: title.trim(),
        content,
        coverImageFile: coverFile,
      })
      setNotice(`Đã đăng bài viết "${title.trim()}".`)
      setCreateOpen(false)
      setTitle('')
      setContent('')
      setCoverFile(null)
      setPage(1)
      await load()
    } catch (err) {
      setError(err.message || 'Không tạo được bài viết.')
    } finally {
      setSaving(false)
    }
  }

  async function handleChangeStatus(blog, nextStatus) {
    setError('')
    setNotice('')
    try {
      await updateAdminBlogStatus(blog.blog_id, nextStatus)
      setNotice(
        `Đã cập nhật bài viết "${blog.title}" sang trạng thái ${
          nextStatus === 'published' ? 'Đã duyệt' : 'Từ chối'
        }.`
      )
      await load()
    } catch (err) {
      setError(err.message || 'Không cập nhật được trạng thái bài viết.')
    }
  }

  async function handleDelete(blog) {
    if (!window.confirm(`Bạn chắc chắn muốn xóa bài viết "${blog.title}"?`)) return
    setError('')
    setNotice('')
    try {
      await deleteAdminBlog(blog.blog_id)
      setNotice(`Đã xóa bài viết "${blog.title}".`)
      await load()
    } catch (err) {
      setError(err.message || 'Không xóa được bài viết.')
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <section className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">NỘI DUNG</p>
          <h1>Bài viết <span>Foury</span></h1>
          <p className="admin-subtitle">Kiểm duyệt bài viết, lọc theo tác giả và thời gian đăng.</p>
        </div>
        <button className="admin-primary-button" onClick={() => setCreateOpen(true)}>+ Tạo bài viết</button>
      </div>

      {error && <div className="admin-alert error"><span>{error}</span><button onClick={() => setError('')}>×</button></div>}
      {notice && <div className="admin-alert success"><span>{notice}</span><button onClick={() => setNotice('')}>×</button></div>}

      <article className="admin-panel">
        <form
          className="admin-toolbar"
          style={{ flexWrap: 'wrap' }}
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            setKeyword(queryInput.trim())
          }}
        >
          <label className="admin-search">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Tìm theo tiêu đề bài viết..."
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
            />
          </label>
          <button type="submit" className="admin-primary-button" disabled={loading}>Tìm</button>

          <select
            value={authorIdFilter}
            onChange={(e) => {
              setPage(1)
              setAuthorIdFilter(e.target.value)
            }}
          >
            <option value="">Tất cả tác giả</option>
            {authors.map((a) => (
              <option key={a.user_id || a.author_id} value={a.user_id || a.author_id}>
                {a.full_name || a.author_name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1)
              setStatusFilter(e.target.value)
            }}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="published">Đã duyệt</option>
            <option value="pending">Chờ duyệt</option>
            <option value="rejected">Từ chối</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setPage(1)
              setDateFilter(e.target.value)
            }}
            style={{ height: 37, border: '1px solid #eee7e8', borderRadius: 8, padding: '0 11px', fontSize: 11 }}
          />

          <button
            type="button"
            className="admin-outline-button"
            onClick={load}
            disabled={loading}
          >
            {loading ? 'Đang tải...' : '↻ Làm mới'}
          </button>

          <span className="admin-result-count">
            Tổng: {total.toLocaleString('vi-VN')} bài viết
          </span>
        </form>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>BÀI VIẾT</th>
                <th>TÁC GIẢ</th>
                <th>NGÀY ĐĂNG</th>
                <th>TRẠNG THÁI</th>
                <th>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="5" className="table-message">Đang tải danh sách bài viết...</td></tr>}
              {!loading && blogs.length === 0 && (
                <tr><td colSpan="5" className="table-message">Không có bài viết phù hợp.</td></tr>
              )}
              {!loading && blogs.map((blog) => {
                const statusInfo = BLOG_STATUS_META[blog.status] || { label: 'Chờ duyệt', cls: 'status-pending' }
                const cover = blog.cover_image || blog.thumbnail_url
                return (
                  <tr key={blog.blog_id}>
                    <td>
                      <div className="product-cell">
                        <div className="product-thumb">
                          {cover ? <img src={resolveMediaUrl(cover)} alt={blog.title} /> : '✎'}
                        </div>
                        <div>
                          <b>{blog.title}</b>
                          <small>Mã #{blog.blog_id}</small>
                        </div>
                      </div>
                    </td>
                    <td>{blog.author_name || blog.author?.full_name || 'Quản trị viên'}</td>
                    <td>{blog.created_at ? new Date(blog.created_at).toLocaleString('vi-VN') : '—'}</td>
                    <td><span className={`status-badge ${statusInfo.cls}`}>{statusInfo.label}</span></td>
                    <td>
                      <div className="table-actions">
                        <button type="button" onClick={() => setViewingBlog(blog)}>Xem</button>
                        {blog.status !== 'published' && blog.status !== 'approved' && (
                          <button onClick={() => handleChangeStatus(blog, 'published')}>Duyệt</button>
                        )}
                        {blog.status !== 'rejected' && (
                          <button onClick={() => handleChangeStatus(blog, 'rejected')}>Từ chối</button>
                        )}
                        <button className="danger-link" onClick={() => handleDelete(blog)}>Xóa</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="admin-table-foot" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Trang {page} / {totalPages}</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="admin-outline-button" disabled={loading || page <= 1} onClick={() => setPage((p) => p - 1)}>
              ← Trước
            </button>
            <button className="admin-outline-button" disabled={loading || page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Sau →
            </button>
          </div>
        </div>
      </article>

      {createOpen && (
        <div className="admin-modal-backdrop" onClick={() => setCreateOpen(false)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-heading">
              <h2>Tạo bài viết mới</h2>
              <button className="modal-close" onClick={() => setCreateOpen(false)}>×</button>
            </div>
            <form onSubmit={handleCreate}>
              <label>Tiêu đề bài viết
                <input required value={title} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label>Nội dung
                <textarea required rows="5" value={content} onChange={(e) => setContent(e.target.value)} />
              </label>
              <label>Ảnh bìa
                <input type="file" accept="image/*" onChange={(e) => setCoverFile(e.target.files?.[0] || null)} />
              </label>
              <div className="admin-modal-actions">
                <button type="button" className="admin-outline-button" onClick={() => setCreateOpen(false)}>Hủy</button>
                <button type="submit" className="admin-primary-button" disabled={saving}>{saving ? 'Đang đăng...' : 'Đăng bài viết'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {viewingBlog && (
        <div className="admin-modal-backdrop" onClick={() => setViewingBlog(null)}>
          <div className="admin-modal" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-heading">
              <div>
                <p className="admin-eyebrow">CHI TIẾT BÀI VIẾT · MÃ #{viewingBlog.blog_id}</p>
                <h2>{viewingBlog.title}</h2>
                <p className="admin-subtitle">
                  Tác giả: {viewingBlog.author_name || viewingBlog.author?.full_name || 'Quản trị viên'} ·{' '}
                  {viewingBlog.created_at ? new Date(viewingBlog.created_at).toLocaleString('vi-VN') : '—'}
                </p>
              </div>
              <button type="button" className="modal-close" onClick={() => setViewingBlog(null)}>×</button>
            </div>

            {(viewingBlog.cover_image || viewingBlog.thumbnail_url) && (
              <img
                src={resolveMediaUrl(viewingBlog.cover_image || viewingBlog.thumbnail_url)}
                alt={viewingBlog.title}
                style={{ width: '100%', maxHeight: 280, objectFit: 'cover', borderRadius: 10, marginBottom: 14 }}
              />
            )}

            <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, maxHeight: 340, overflowY: 'auto', padding: '4px 2px' }}>
              {viewingBlog.content || 'Bài viết chưa có nội dung.'}
            </div>

            <div className="admin-modal-actions">
              <button type="button" className="admin-outline-button" onClick={() => setViewingBlog(null)}>Đóng</button>
              {viewingBlog.status !== 'published' && viewingBlog.status !== 'approved' && (
                <button
                  type="button"
                  className="admin-primary-button"
                  onClick={async () => {
                    await handleChangeStatus(viewingBlog, 'published')
                    setViewingBlog(null)
                  }}
                >
                  Duyệt bài
                </button>
              )}
              {viewingBlog.status !== 'rejected' && (
                <button
                  type="button"
                  className="admin-outline-button"
                  onClick={async () => {
                    await handleChangeStatus(viewingBlog, 'rejected')
                    setViewingBlog(null)
                  }}
                >
                  Từ chối
                </button>
              )}
              <button
                type="button"
                className="admin-danger-button"
                onClick={async () => {
                  await handleDelete(viewingBlog)
                  setViewingBlog(null)
                }}
              >
                Xóa bài
              </button>
            </div>
          </div>
        </div>
      )}

    </section>
  )
}
