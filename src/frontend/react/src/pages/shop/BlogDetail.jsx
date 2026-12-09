import { useEffect, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { createBlogComment, deleteBlogComment, getBlogComments, getBlogDetail, updateBlogComment, likeBlog, unlikeBlog } from '../../services/blogService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'

export default function BlogDetail({ blogId, onBack }) {
    const { user, isAuthenticated } = useAuth()
    const [blog, setBlog] = useState(null)
    const [comments, setComments] = useState([])
    const [content, setContent] = useState('')
    const [replyTo, setReplyTo] = useState(null)
    const [error, setError] = useState('')
    async function load() {
        try { const [b, c] = await Promise.all([getBlogDetail(blogId), getBlogComments(blogId, { page: 1, limit: 100 })]); setBlog(b); setComments(c.items || []) }
        catch (e) { setError(e.message) }
    }
    useEffect(() => { load() }, [blogId])
    async function submit(e) {
        e.preventDefault(); setError('')
        try { await createBlogComment(blogId, { content, parent_id: replyTo }); setContent(''); setReplyTo(null); await load() }
        catch (e) { setError(e.message) }
    }
    async function editComment(comment) {
        const next = window.prompt('Chỉnh sửa bình luận', comment.content)
        if (next === null || !next.trim()) return
        try { await updateBlogComment(comment.comment_id, { content: next.trim() }); await load() } catch (e) { setError(e.message) }
    }
    async function removeComment(id) {
        if (!window.confirm('Xóa bình luận này?')) return
        try { await deleteBlogComment(id); await load() } catch (e) { setError(e.message) }
    }
    if (!blog) return <main className="page-container"><button className="back-link" onClick={onBack}>← Quay lại</button><p>{error || 'Đang tải bài viết...'}</p></main>
    return <main className="page-container blog-detail"><button className="back-link" onClick={onBack}>← Quay lại</button>{blog.thumbnail_url && <img className="blog-cover" src={resolveMediaUrl(blog.thumbnail_url)} alt={blog.title} />}<p className="section-eyebrow">{blog.author?.full_name}</p><h1>{blog.title}</h1><p className="blog-content">{blog.content}</p>
        <section className="blog-comments"><h2>Bình luận ({comments.length})</h2>{isAuthenticated ? <form onSubmit={submit}><p>{replyTo ? `Đang phản hồi bình luận #${replyTo}` : 'Chia sẻ suy nghĩ của bạn'}</p><textarea rows="3" required value={content} onChange={e => setContent(e.target.value)} /><button className="primary-button">Gửi bình luận</button>{replyTo && <button type="button" className="text-link" onClick={() => setReplyTo(null)}>Hủy phản hồi</button>}</form> : <p>Đăng nhập để bình luận.</p>}
        {error && <p className="form-error">{error}</p>}
        {comments.map(comment => <article className="comment-card" key={comment.comment_id} style={{ marginLeft: comment.parent_id ? 28 : 0 }}><strong>{comment.author?.full_name || 'Người dùng'}</strong><p>{comment.content}</p>{isAuthenticated && <div className="button-row"><button className="text-link" onClick={() => setReplyTo(comment.comment_id)}>Trả lời</button>{Number(user?.user_id) === Number(comment.user_id) && <><button className="text-link" onClick={() => editComment(comment)}>Sửa</button><button className="text-link danger-link" onClick={() => removeComment(comment.comment_id)}>Xóa</button></>}</div>}</article>)}</section>
    </main>
}
