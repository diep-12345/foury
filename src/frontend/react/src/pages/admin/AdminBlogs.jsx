import { useEffect, useState } from 'react'
import {
  fetchAdminBlogs,
  fetchAdminBlogAuthors,
  createAdminBlog,
  updateAdminBlogStatus,
  deleteAdminBlog,
  fetchAdminBlogComments,
  deleteAdminBlogComment,
} from '../../services/admin/adminService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import AdminPagination from '../../components/admin/AdminPagination.jsx'

const BLOG_STATUS_META = {
  published: { label: 'Đang hiện', cls: 'status-active' },
  hidden: { label: 'Đang ẩn', cls: 'status-cancelled' },
}

const INITIAL_COMMENT_LIMIT = 4
const COMMENT_STEP = 5

export default function AdminBlogs({ initialFilter = {} }) {
  const [blogs, setBlogs] = useState([])
  const [authors, setAuthors] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)

  const [queryInput, setQueryInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [authorIdFilter, setAuthorIdFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState(initialFilter.status || 'all')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [busyBlogId, setBusyBlogId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [coverFile, setCoverFile] = useState(null)

  const [viewingBlog, setViewingBlog] = useState(null)
  const [modalSize, setModalSize] = useState('normal') // 'normal' | 'wide'
  const [comments, setComments] = useState([])
  const [visibleComments, setVisibleComments] = useState(INITIAL_COMMENT_LIMIT)
  const [loadingComments, setLoadingComments] = useState(false)
  const [commentError, setCommentError] = useState('')
  const [deletingCommentId, setDeletingCommentId] = useState(null)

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
        title: keyword || undefined,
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
  }, [page, limit, keyword, authorIdFilter, statusFilter, dateFilter])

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
    setBusyBlogId(blog.blog_id)
    setError('')
    setNotice('')
    try {
      await updateAdminBlogStatus(blog.blog_id, nextStatus)
      const label = BLOG_STATUS_META[nextStatus]?.label || nextStatus
      setNotice(`Đã cập nhật bài viết "${blog.title}" sang trạng thái "${label}".`)
      setBlogs((prev) =>
        prev.map((item) =>
          item.blog_id === blog.blog_id ? { ...item, status: nextStatus } : item
        )
      )
      setViewingBlog((prev) =>
        prev && prev.blog_id === blog.blog_id ? { ...prev, status: nextStatus } : prev
      )
      await load()
    } catch (err) {
      setError(err.message || 'Không cập nhật được trạng thái bài viết.')
    } finally {
      setBusyBlogId(null)
    }
  }

  async function handleDelete(blog) {
    if (!window.confirm(`Bạn chắc chắn muốn xóa bài viết "${blog.title}"?`)) return false
    setBusyBlogId(blog.blog_id)
    setError('')
    setNotice('')
    try {
      await deleteAdminBlog(blog.blog_id)
      setNotice(`Đã xóa bài viết "${blog.title}".`)
      if (viewingBlog?.blog_id === blog.blog_id) {
        setViewingBlog(null)
      }
      await load()
      return true
    } catch (err) {
      setError(err.message || 'Không xóa được bài viết.')
      return false
    } finally {
      setBusyBlogId(null)
    }
  }

  async function loadComments(blogId) {
    setLoadingComments(true)
    setCommentError('')
    setVisibleComments(INITIAL_COMMENT_LIMIT)
    try {
      const res = await fetchAdminBlogComments(blogId, { page: 1, limit: 50 })
      const list = Array.isArray(res) ? res : res?.items ?? []
      setComments(list)
    } catch (err) {
      setCommentError(err.message || 'Không tải được bình luận.')
      setComments([])
    } finally {
      setLoadingComments(false)
    }
  }

  function handleOpenView(blog) {
    setViewingBlog(blog)
    setModalSize('normal')
    loadComments(blog.blog_id)
  }

  async function handleDeleteComment(comment) {
    if (!window.confirm(`Xóa bình luận vi phạm của "${comment.author?.full_name || 'Người dùng'}"?`)) return
    setDeletingCommentId(comment.comment_id)
    setCommentError('')
    try {
      await deleteAdminBlogComment(comment.comment_id)
      setComments((prev) => prev.filter((c) => c.comment_id !== comment.comment_id))
      setNotice(`Đã xóa bình luận #${comment.comment_id}.`)
    } catch (err) {
      setCommentError(err.message || 'Không xóa được bình luận.')
    } finally {
      setDeletingCommentId(null)
    }
  }

  const displayedComments = comments.slice(0, visibleComments)

  return (
    <section className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">NỘI DUNG</p>
          <h1>Bài viết <span>Foury</span></h1>
          <p className="admin-subtitle">Kiểm duyệt bài viết, lọc theo tiêu đề, tác giả và thời gian đăng.</p>
        </div>
        <button className="admin-primary-button" onClick={() => setCreateOpen(true)}>+ Tạo bài viết</button>
      </div>

      {error && (
        <div className="admin-alert error">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}>×</button>
        </div>
      )}
      {notice && (
        <div className="admin-alert success">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')}>×</button>
        </div>
      )}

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
            <option value="published">Đang hiện</option>
            <option value="hidden">Đang ẩn</option>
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
                <th>MÃ BÀI</th>
                <th>BÀI VIẾT</th>
                <th>TÁC GIẢ</th>
                <th>NGÀY ĐĂNG</th>
                <th>TRẠNG THÁI</th>
                <th>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="6" className="table-message">Đang tải danh sách bài viết...</td></tr>}
              {!loading && blogs.length === 0 && (
                <tr><td colSpan="6" className="table-message">Không có bài viết phù hợp.</td></tr>
              )}
              {!loading && blogs.map((blog) => {
                const statusInfo = BLOG_STATUS_META[blog.status] || { label: 'Chờ duyệt', cls: 'status-pending' }
                const cover = blog.cover_image || blog.thumbnail_url
                const isHidden = blog.status === 'hidden'
                const nextStatus = isHidden ? 'published' : 'hidden'
                const busy = busyBlogId === blog.blog_id
                return (
                  <tr key={blog.blog_id}>
                    <td><b>#{blog.blog_id}</b></td>
                    <td>
                      <div className="product-cell">
                        <div className="product-thumb">
                          {cover ? <img src={resolveMediaUrl(cover)} alt={blog.title} /> : '✎'}
                        </div>
                        <div>
                          <b>{blog.title}</b>
                        </div>
                      </div>
                    </td>
                    <td>{blog.author_name || blog.author?.full_name || 'Quản trị viên'}</td>
                    <td>{blog.created_at ? new Date(blog.created_at).toLocaleString('vi-VN') : '—'}</td>
                    <td><span className={`status-badge ${statusInfo.cls}`}>{statusInfo.label}</span></td>
                    <td>
                      <div className="table-actions">
                        <button type="button" onClick={() => handleOpenView(blog)}>Xem</button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleChangeStatus(blog, nextStatus)}
                        >
                          {busy ? 'Đang lưu...' : isHidden ? 'Hiện' : 'Ẩn'}
                        </button>
                        <button
                          type="button"
                          className="danger-link"
                          disabled={busy}
                          onClick={() => handleDelete(blog)}
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <AdminPagination
          page={page}
          limit={limit}
          total={total}
          pageSizeOptions={[10, 20, 50, 100]}
          onPageChange={(nextPage) => setPage(nextPage)}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit)
            setPage(1)
          }}
        />
      </article>

      {createOpen && (
        <div className="admin-modal-backdrop" onClick={() => setCreateOpen(false)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-heading">
              <h2>Tạo bài viết mới</h2>
              <button type="button" className="modal-close" onClick={() => setCreateOpen(false)}>×</button>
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
                <button type="submit" className="admin-primary-button" disabled={saving}>
                  {saving ? 'Đang đăng...' : 'Đăng bài viết'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingBlog && (
        <div className="admin-modal-backdrop" onClick={() => setViewingBlog(null)}>
          <div
            className="admin-modal"
            style={{
              maxWidth: modalSize === 'wide' ? 1020 : 680,
              width: modalSize === 'wide' ? '92vw' : '100%',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-heading">
              <div>
                <p className="admin-eyebrow">CHI TIẾT BÀI VIẾT · MÃ #{viewingBlog.blog_id}</p>
                <h2>{viewingBlog.title}</h2>
                <p className="admin-subtitle">
                  Tác giả: {viewingBlog.author_name || viewingBlog.author?.full_name || 'Quản trị viên'} ·{' '}
                  {viewingBlog.created_at ? new Date(viewingBlog.created_at).toLocaleString('vi-VN') : '—'}
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  className="admin-outline-button"
                  onClick={() => setModalSize((s) => (s === 'normal' ? 'wide' : 'normal'))}
                >
                  {modalSize === 'normal' ? 'Mở rộng' : 'Thu gọn khung'}
                </button>
                <button type="button" className="modal-close" onClick={() => setViewingBlog(null)}>×</button>
              </div>
            </div>

            <div
              style={{
                maxHeight: modalSize === 'wide' ? '72vh' : '62vh',
                overflowY: 'auto',
                paddingRight: 4,
              }}
            >
              {(viewingBlog.cover_image || viewingBlog.thumbnail_url) && (
                <img
                  src={resolveMediaUrl(viewingBlog.cover_image || viewingBlog.thumbnail_url)}
                  alt={viewingBlog.title}
                  style={{ width: '100%', maxHeight: 280, objectFit: 'cover', borderRadius: 10, marginBottom: 14 }}
                />
              )}

              <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, padding: '4px 2px' }}>
                {viewingBlog.content || 'Bài viết chưa có nội dung.'}
              </div>

              <div style={{ marginTop: 16, borderTop: '1px solid #eee7e8', paddingTop: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <b>Bình luận bài viết ({comments.length})</b>
                  {comments.length > INITIAL_COMMENT_LIMIT && (
                    <small style={{ color: '#8f7f82' }}>
                      Đang hiển thị {displayedComments.length}/{comments.length}
                    </small>
                  )}
                </div>

                {commentError && <p className="form-error">{commentError}</p>}
                {loadingComments ? (
                  <p className="table-message">Đang tải bình luận...</p>
                ) : comments.length === 0 ? (
                  <p className="table-message">Chưa có bình luận nào.</p>
                ) : (
                  <>
                    <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0', display: 'grid', gap: 8 }}>
                      {displayedComments.map((c) => (
                        <li
                          key={c.comment_id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: 12,
                            padding: 10,
                            borderRadius: 8,
                            border: '1px solid #f0e6e8',
                          }}
                        >
                          <div>
                            <b>{c.author?.full_name || `User #${c.user_id}`}</b>
                            <small style={{ marginLeft: 8, color: '#8f7f82' }}>
                              {c.created_at ? new Date(c.created_at).toLocaleString('vi-VN') : ''}
                            </small>
                            <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap' }}>{c.content}</p>
                          </div>
                          <button
                            type="button"
                            className="admin-danger-button btn-xs"
                            style={{ flexShrink: 0 }}
                            disabled={deletingCommentId === c.comment_id}
                            onClick={() => handleDeleteComment(c)}
                          >
                            {deletingCommentId === c.comment_id ? 'Đang xóa...' : 'Xóa'}
                          </button>
                        </li>
                      ))}
                    </ul>

                    {comments.length > INITIAL_COMMENT_LIMIT && (
                      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                        {visibleComments < comments.length && (
                          <button
                            type="button"
                            className="admin-outline-button"
                            onClick={() =>
                              setVisibleComments((prev) => Math.min(prev + COMMENT_STEP, comments.length))
                            }
                          >
                            Xem thêm bình luận ({comments.length - visibleComments} còn lại)
                          </button>
                        )}
                        {visibleComments > INITIAL_COMMENT_LIMIT && (
                          <button
                            type="button"
                            className="admin-outline-button"
                            onClick={() => setVisibleComments(INITIAL_COMMENT_LIMIT)}
                          >
                            Thu gọn bình luận
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="admin-modal-actions">
              <button type="button" className="admin-outline-button" onClick={() => setViewingBlog(null)}>Đóng</button>
              {viewingBlog.status !== 'published' && (
                <button
                  type="button"
                  className="admin-primary-button"
                  disabled={busyBlogId === viewingBlog.blog_id}
                  onClick={() => handleChangeStatus(viewingBlog, 'published')}
                >
                  Hiện bài
                </button>
              )}
              {viewingBlog.status !== 'hidden' && (
                <button
                  type="button"
                  className="admin-outline-button"
                  disabled={busyBlogId === viewingBlog.blog_id}
                  onClick={() => handleChangeStatus(viewingBlog, 'hidden')}
                >
                  Ẩn bài
                </button>
              )}
              <button
                type="button"
                className="admin-danger-button"
                disabled={busyBlogId === viewingBlog.blog_id}
                onClick={() => handleDelete(viewingBlog)}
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
