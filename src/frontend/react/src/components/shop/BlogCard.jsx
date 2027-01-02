import { resolveMediaUrl } from '../../services/apiClient.js'

function formatDate(value) {
    if (!value) return ''
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ''
    return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function HeartIcon({ filled = false }) {
    return <svg viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.8 4.8a5.4 5.4 0 0 0-7.6 0L12 6l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.6a5.4 5.4 0 0 0 0-7.6Z" /></svg>
}

function CommentIcon() {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-1 2v-5.5A7.5 7.5 0 1 1 20 11.5Z" /></svg>
}

export default function BlogCard({ blog, onClick, onLike, onComment, onEdit, onDelete, liked = false, isOwner = false }) {
    const title = blog.title || 'Bài viết chưa có tiêu đề'
    const author = blog.author?.full_name || blog.author?.username || blog.author_name || 'Cộng đồng Foury'
    const image = blog.thumbnail_url ? resolveMediaUrl(blog.thumbnail_url) : '/images/banners/inspiration-soft.svg'
    const content = String(blog.content || '')

    return (
        <article className="blog-card">
            <button type="button" className="blog-card-image" onClick={onClick} aria-label={`Đọc bài ${title}`}>
                <img src={image} alt={title} loading="lazy" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = '/images/banners/inspiration-soft.svg' }} />
                <span className="blog-card-image-label">FOURY JOURNAL</span>
            </button>

            <div className="blog-card-content">
                <div className="blog-card-topline">
                    <span className="blog-card-eyebrow">{blog.category_name || 'Xu hướng'}</span>
                    <time dateTime={blog.created_at}>{formatDate(blog.created_at)}</time>
                </div>

                <h2><button type="button" className="blog-card-title" onClick={onClick}>{title}</button></h2>
                <p className="blog-card-description">{content.slice(0, 115)}{content.length > 115 ? '…' : ''}</p>

                <div className="blog-card-author-row">
                    <span className="blog-card-author-mark">{author.charAt(0).toUpperCase()}</span>
                    <span className="blog-card-author">{author}</span>
                </div>

                <div className="blog-card-footer">
                    <div className="blog-card-stats">
                        <button type="button" className={`blog-card-stat-button blog-card-stat-like ${liked ? 'is-liked' : ''}`} data-foury-heart="true" onClick={onLike} aria-label={liked ? 'Bỏ thích bài viết' : 'Thích bài viết'} aria-pressed={liked}>
                            <HeartIcon filled={liked} />
                            <span>{blog.like_count ?? 0}</span>
                        </button>
                        <button type="button" className="blog-card-stat-button" onClick={onComment} aria-label="Xem bình luận">
                            <CommentIcon />
                            <span>{blog.comment_count ?? 0}</span>
                        </button>
                    </div>

                    <div className="blog-card-actions">
                        <button type="button" className="blog-card-read" onClick={onClick}>Chi tiết <i className="fa-solid fa-arrow-right" /></button>
                        {isOwner && <>
                            <button type="button" className="text-link" onClick={onEdit}>Sửa</button>
                            <button type="button" className="text-link danger-link" onClick={onDelete}>Xóa</button>
                        </>}
                    </div>
                </div>
            </div>
        </article>
    )
}
