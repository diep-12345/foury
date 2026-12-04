// Trang cảm hứng thời trang với nội dung biên tập tĩnh

import { useEffect, useState } from 'react'
import BlogCard from '../../components/shop/BlogCard.jsx'
import { getBlogs, createBlog } from '../../services/blogService.js'
import { getAuthToken } from '../../services/apiClient.js'

function extractItems(response) {
  if (Array.isArray(response)) return response
  return response?.items || response?.blogs || response?.data || []
}

export default function Blogs({ onOpenBlog }) {
  const [blogs, setBlogs] = useState([])
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [form, setForm] = useState({
    title: '',
    content: '',
    cover_image_url: '',
  })

  const limit = 9

  async function loadBlogs() {
    try {
      setLoading(true)
      setError('')

      const response = await getBlogs({
        keyword,
        page,
        limit,
      })

      setBlogs(extractItems(response))
      setTotal(response?.total ?? 0)
    } catch (err) {
      setError(err.message || 'Không thể tải danh sách bài viết.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadBlogs()
  }, [keyword, page])

  async function handleCreate(e) {
    e.preventDefault()

    if (!getAuthToken()) {
      setError('Vui lòng đăng nhập để đăng bài.')
      return
    }

    try {
      setSubmitting(true)
      await createBlog(form)

      setForm({
        title: '',
        content: '',
        cover_image_url: '',
      })

      setShowForm(false)
      setPage(1)
      await loadBlogs()
    } catch (err) {
      setError(err.message || 'Không thể đăng bài.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="page-container blog-page">
      <div className="store-title">
        <p className="section-eyebrow">THE SOLÉA JOURNAL</p>
        <h1>Cảm hứng mặc đẹp</h1>
        <p>Chia sẻ câu chuyện, phong cách và cảm hứng thời trang.</p>
      </div>

      <div className="blog-toolbar">
        <input
          type="search"
          placeholder="Tìm kiếm bài viết..."
          value={keyword}
          onChange={(e) => {
            setKeyword(e.target.value)
            setPage(1)
          }}
        />

        <button
          className="primary-button"
          onClick={() => setShowForm(!showForm)}
        >
          Viết bài mới
        </button>
      </div>

      {showForm && (
        <form className="blog-form" onSubmit={handleCreate}>
          <h2>Đăng bài viết</h2>

          <input
            required
            maxLength={255}
            placeholder="Tiêu đề bài viết"
            value={form.title}
            onChange={(e) =>
              setForm({ ...form, title: e.target.value })
            }
          />

          <input
            type="url"
            placeholder="Đường dẫn ảnh bìa"
            value={form.cover_image_url}
            onChange={(e) =>
              setForm({ ...form, cover_image_url: e.target.value })
            }
          />

          <textarea
            required
            rows={8}
            placeholder="Nội dung bài viết..."
            value={form.content}
            onChange={(e) =>
              setForm({ ...form, content: e.target.value })
            }
          />

          <button className="primary-button" disabled={submitting}>
            {submitting ? 'Đang đăng...' : 'Đăng bài'}
          </button>
        </form>
      )}

      {error && <p className="form-error">{error}</p>}

      {loading ? (
        <p>Đang tải bài viết...</p>
      ) : blogs.length ? (
        <>
          <div className="blog-grid">
            {blogs.map((blog) => (
              <BlogCard
                key={blog.blog_id ?? blog.id}
                blog={blog}
                onClick={() => onOpenBlog(blog.blog_id ?? blog.id)}
              />
            ))}
          </div>

          <div className="pagination">
            <button
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Trước
            </button>

            <span>
              Trang {page} / {Math.max(1, Math.ceil(total / limit))}
            </span>

            <button
              disabled={page >= Math.ceil(total / limit)}
              onClick={() => setPage(page + 1)}
            >
              Tiếp
            </button>
          </div>
        </>
      ) : (
        <div className="empty-state">
          <h2>Chưa có bài viết</h2>
          <p>Hãy thử từ khóa khác hoặc đăng bài viết đầu tiên.</p>
        </div>
      )}
    </main>
  )
}
