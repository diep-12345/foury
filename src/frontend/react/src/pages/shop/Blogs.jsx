import { useEffect, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { createBlog, deleteBlog, getBlogs, likeBlog, unlikeBlog, updateBlog } from '../../services/blogService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'

export default function Blogs({ onOpenBlog }) {
    const { isAuthenticated, user } = useAuth()
    const [items, setItems] = useState([])
    const [likedIds, setLikedIds] = useState(() => { try { return new Set(JSON.parse(localStorage.getItem('solea-blog-likes') || '[]')) } catch { return new Set() } })
    const [error, setError] = useState('')
    const [formOpen, setFormOpen] = useState(false)
    const [form, setForm] = useState({ title: '', content: '', cover_image: null })
    const [busy, setBusy] = useState(false)
    async function load() { try { const result = await getBlogs({ page: 1, limit: 30 }); setItems(result.items || []) } catch (e) { setError(e.message) } }
    useEffect(() => { load() }, [])
    async function submit(e) {
        e.preventDefault(); setBusy(true); setError('')
        try { await createBlog(form); setForm({ title: '', content: '', cover_image: null }); setFormOpen(false); await load() }
        catch (e) { setError(e.message) } finally { setBusy(false) }
    }
    async function toggleLike(blog) {
        const liked = likedIds.has(blog.blog_id)
        try {
            if (liked) await unlikeBlog(blog.blog_id)
            else await likeBlog(blog.blog_id)
            setLikedIds(current => {
                const next = new Set(current)
                if (liked) next.delete(blog.blog_id)
                else next.add(blog.blog_id)
                localStorage.setItem('solea-blog-likes', JSON.stringify([...next]))
                return next
            })
        } catch (e) { setError(e.message) }
    }
    async function edit(blog) {
        const title = window.prompt('Tiêu đề bài viết', blog.title)
        if (title === null) return
        const content = window.prompt('Nội dung bài viết', blog.content)
        if (content === null) return
        try { await updateBlog(blog.blog_id, { title, content }); await load() }
        catch (e) { setError(e.message) }
    }
    async function remove(blog) {
        if (!window.confirm('Xóa bài viết này?')) return
        try { await deleteBlog(blog.blog_id); await load() } catch (e) { setError(e.message) }
    }
    return <main className="page-container blog-page"><header className="store-title"><p className="section-eyebrow">THE SOLEÁ JOURNAL</p><h1>Câu chuyện phong cách</h1><p>Chia sẻ cảm hứng và những câu chuyện thời trang.</p></header>
        {isAuthenticated && <button className="primary-button" onClick={() => setFormOpen(v => !v)}>Viết bài mới</button>}
        {formOpen && <form className="blog-editor" onSubmit={submit}><h2>Bài viết mới</h2><label>Tiêu đề<input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></label><label>Nội dung<textarea required rows="7" value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} /></label><label>Ảnh bìa<input type="file" accept="image/*" onChange={e => setForm({ ...form, cover_image: e.target.files?.[0] || null })} /></label><button className="primary-button" disabled={busy}>{busy ? 'Đang đăng...' : 'Đăng bài'}</button></form>}
        {error && <p className="form-error">{error}</p>}
        <div className="blog-grid">{items.map(blog => <article className="blog-card" key={blog.blog_id}>{blog.thumbnail_url && <img src={resolveMediaUrl(blog.thumbnail_url)} alt={blog.title} />}<div><p className="section-eyebrow">{blog.author?.full_name || 'Cộng đồng Soléa'}</p><h2>{blog.title}</h2><p>{blog.content.slice(0, 180)}{blog.content.length > 180 ? '…' : ''}</p><div className="button-row"><button className="text-link" onClick={() => onOpenBlog(blog.blog_id)}>Đọc tiếp</button><button className="text-link" onClick={() => toggleLike(blog)}>{likedIds.has(blog.blog_id) ? '♥ Bỏ thích' : '♡ Thích'}</button>{Number(user?.user_id) === Number(blog.user_id) && <><button className="text-link" onClick={() => edit(blog)}>Sửa</button><button className="text-link danger-link" onClick={() => remove(blog)}>Xóa</button></>}</div></div></article>)}</div>
        {!items.length && !error && <p className="empty-inline">Chưa có bài viết nào.</p>}
    </main>
}
