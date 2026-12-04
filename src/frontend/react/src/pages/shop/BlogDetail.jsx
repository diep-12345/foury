
import { useEffect, useState } from 'react'
import {
  getBlogDetail,
  updateBlog,
  deleteBlog,
  likeBlog,
  unlikeBlog,
} from '../../services/blogService.js'

import {
  getComments,
  createComment,
  updateComment,
  deleteComment,
} from '../../services/commentService.js'

import { getAuthToken } from '../../services/apiClient.js'
import { useAuth } from '../../contexts/AuthContext.jsx'

function getId(item) {
  return item?.comment_id ?? item?.id ?? item?.blog_id
}

function getItems(response) {
  if (Array.isArray(response)) return response
  return response?.items || response?.comments || response?.data || []
}

export default function BlogDetail({ blogId, onBack }) {
  const { user } = useAuth()
  const [blog, setBlog] = useState(null)
  const [comments, setComments] = useState([])
  const [content, setContent] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [editingComment, setEditingComment] = useState(null)
  const [editContent, setEditContent] = useState('')
  const [editingBlog, setEditingBlog] = useState(false)
  const [blogForm, setBlogForm] = useState({
    title: '',
    content: '',
    cover_image_url: '',
  })
  const [liked, setLiked] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadData() {
    try {
      setLoading(true)

      const [blogData, commentData] = await Promise.all([
        getBlogDetail(blogId),
        getComments(blogId, { page: 1, limit: 50 }),
      ])

      const currentBlog = blogData?.blog || blogData
      setBlog(currentBlog)
      setComments(getItems(commentData))

      setBlogForm({
        title: currentBlog.title || '',
        content: currentBlog.content || '',
        cover_image_url: currentBlog.cover_image_url || '',
      })

      setLiked(Boolean(currentBlog.liked))
    } catch (err) {
      setError(err.message || 'Không thể tải bài viết.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [blogId])

  async function handleLike() {
    if (!getAuthToken()) {
      setError('Vui lòng đăng nhập để thích bài viết.')
      return
    }

    try {
      const response = liked
        ? await unlikeBlog(blogId)
        : await likeBlog(blogId)

      setLiked(Boolean(response?.liked ?? !liked))

      setBlog((current) => ({
        ...current,
        like_count: response?.like_count ??
          Math.max(0, (current.like_count || 0) + (liked ? -1 : 1)),
      }))
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleComment(e) {
    e.preventDefault()

    if (!getAuthToken()) {
      setError('Vui lòng đăng nhập để bình luận.')
      return
    }

    if (!content.trim()) return

    try {
      await createComment(blogId, {
        content: content.trim(),
        parent_id: replyTo,
      })

      setContent('')
      setReplyTo(null)
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleUpdateComment(commentId) {
    try {
      await updateComment(commentId, editContent.trim())
      setEditingComment(null)
      setEditContent('')
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDeleteComment(commentId) {
    if (!window.confirm('Bạn có chắc muốn xóa bình luận này?')) return

    try {
      await deleteComment(commentId)
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleUpdateBlog(e) {
    e.preventDefault()

    try {
      await updateBlog(blogId, blogForm)
      setEditingBlog(false)
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDeleteBlog() {
    if (!window.confirm('Bạn có chắc muốn xóa bài viết này?')) return

    try {
      await deleteBlog(blogId)
      onBack()
    } catch (err) {
      setError(err.message)
    }
  }

  if (loading) return <main className="page-container">Đang tải bài viết...</main>

  if (!blog) {
    return (
      <main className="page-container">
        <p className="form-error">{error || 'Không tìm thấy bài viết.'}</p>
        <button onClick={onBack}>Quay lại</button>
      </main>
    )
  }

  const authorId = blog.author_id ?? blog.user_id
  const currentUserId = blog.current_user_id ?? blog.viewer_id
  const isOwner = currentUserId && String(authorId) === String(currentUserId)

  return (
    <main className="page-container blog-detail">
      <button className="secondary-button" onClick={onBack}>
        ← Quay lại danh sách
      </button>

      {error && <p className="form-error">{error}</p>}

      {editingBlog ? (
        <form className="blog-form" onSubmit={handleUpdateBlog}>
          <h2>Chỉnh sửa bài viết</h2>

          <input
            required
            value={blogForm.title}
            onChange={(e) =>
              setBlogForm({ ...blogForm, title: e.target.value })
            }
          />

          <input
            type="url"
            placeholder="Ảnh bìa"
            value={blogForm.cover_image_url}
            onChange={(e) =>
              setBlogForm({ ...blogForm, cover_image_url: e.target.value })
            }
          />

          <textarea
            required
            rows={10}
            value={blogForm.content}
            onChange={(e) =>
              setBlogForm({ ...blogForm, content: e.target.value })
            }
          />

          <button className="primary-button">Lưu thay đổi</button>
          <button type="button" onClick={() => setEditingBlog(false)}>
            Hủy
          </button>
        </form>
      ) : (
        <>
          <article>
            <h1>{blog.title}</h1>

            <p className="blog-author">
              {blog.author?.full_name ||
                blog.author?.username ||
                blog.author_name ||
                'Thành viên Soléa'}
            </p>

            {blog.cover_image_url && (
              <img
                className="blog-cover"
                src={blog.cover_image_url}
                alt={blog.title}
              />
            )}

            <div className="blog-content">
              {blog.content}
            </div>
          </article>

          {isOwner && (
            <div className="blog-actions">
              <button onClick={() => setEditingBlog(true)}>Sửa bài</button>
              <button onClick={handleDeleteBlog}>Xóa bài</button>
            </div>
          )}
        </>
      )}

      <div className="blog-like">
        <button onClick={handleLike}>
          {liked ? '♥ Đã thích' : '♡ Thích bài viết'}
        </button>
        <span>{blog.like_count || 0} lượt thích</span>
      </div>

      <section className="blog-comments">
        <h2>Bình luận ({comments.length})</h2>

        <form onSubmit={handleComment}>
          {replyTo && (
            <p>
              Đang trả lời bình luận
              <button type="button" onClick={() => setReplyTo(null)}>
                Hủy
              </button>
            </p>
          )}

          <textarea
            rows={3}
            placeholder="Viết bình luận..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />

          <button className="primary-button">Gửi bình luận</button>
        </form>

        {comments.map((comment) => {
          const commentId = getId(comment)

          return (
            <div className="blog-comment" key={commentId}>
              <strong>
                {comment.author?.full_name ||
                  comment.author?.username ||
                  comment.author_name ||
                  'Thành viên'}
              </strong>

              {editingComment === commentId ? (
                <>
                  <textarea
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                  />

                  <button onClick={() => handleUpdateComment(commentId)}>
                    Lưu
                  </button>

                  <button onClick={() => setEditingComment(null)}>
                    Hủy
                  </button>
                </>
              ) : (
                <p>{comment.content}</p>
              )}

              <div className="comment-actions">
                {getAuthToken() && (
                  <button onClick={() => setReplyTo(commentId)}>
                    Trả lời
                  </button>
                )}

                {user && String(user.user_id) === String(comment.user_id) && (
                  <>
                    <button
                      onClick={() => {
                        setEditingComment(commentId)
                        setEditContent(comment.content || '')
                      }}
                    >
                      Sửa
                    </button>

                    <button onClick={() => handleDeleteComment(commentId)}>
                      Xóa
                    </button>
                  </>
                )}
              </div>

              {comment.replies?.map((reply) => (
                <div className="blog-comment-reply" key={getId(reply)}>
                  <strong>
                    {reply.author?.full_name || reply.author_name || 'Thành viên'}
                  </strong>
                  <p>{reply.content}</p>
                </div>
              ))}
            </div>
          )
        })}
      </section>
    </main>
  )
}
