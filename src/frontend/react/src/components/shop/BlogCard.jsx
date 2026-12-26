import { resolveMediaUrl } from '../../services/apiClient.js'

function formatRelativeTime(dateString) {
    if (!dateString) return ''

    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return ''

    const diff = date.getTime() - Date.now()
    const seconds = Math.floor(Math.abs(diff) / 1000)

    if (seconds < 10) return 'Vừa xong'

    const units = [
        { value: 31536000, label: 'năm' },
        { value: 2592000, label: 'tháng' },
        { value: 86400, label: 'ngày' },
        { value: 3600, label: 'giờ' },
        { value: 60, label: 'phút' },
        { value: 1, label: 'giây' }
    ]

    const unit = units.find(item => seconds >= item.value)
    const value = Math.floor(seconds / unit.value)

    return diff > 0
        ? `Sau ${value} ${unit.label}`
        : `${value} ${unit.label} trước`
}

function HeartIcon({ filled = false, size = 16 }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill={filled ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
    )
}

export default function BlogCard({
    blog,
    onClick,
    onLike,
    onEdit,
    onDelete,
    liked = false,
    isOwner = false
}) {
    const title = blog.title || 'Bài viết chưa có tiêu đề'

    const author =
        blog.author?.full_name ||
        blog.author?.username ||
        blog.author_name ||
        'Cộng đồng Foury'

    const image = blog.thumbnail_url
        ? resolveMediaUrl(blog.thumbnail_url)
        : '/images/banners/inspiration-soft.svg'

    const content = String(blog.content || '')
    const publishedAt = formatRelativeTime(blog.created_at)

    return (
        <article className="blog-card">
            <button
                className="blog-card-image"
                onClick={onClick}
                aria-label={`Đọc bài ${title}`}
            >
                <img
                    src={image}
                    alt={title}
                    loading="lazy"
                    onError={e => {
                        e.currentTarget.onerror = null
                        e.currentTarget.src =
                            '/images/banners/inspiration-soft.svg'
                    }}
                />

                <span className="blog-card-image-label">
                    FOURY JOURNAL
                </span>
            </button>

            <div className="blog-card-content">
                <div className="blog-card-topline">
                    <span className="blog-card-eyebrow">
                        STYLE & INSPIRATION
                    </span>

                    {publishedAt && (
                        <time dateTime={blog.created_at}>
                            {publishedAt}
                        </time>
                    )}
                </div>

                <h2>
                    <button
                        className="blog-card-title"
                        onClick={onClick}
                    >
                        {title}
                    </button>
                </h2>

                <p className="blog-card-description">
                    {content.slice(0, 160)}
                    {content.length > 160 ? '…' : ''}
                </p>

                <div className="blog-card-author-row">
                    <span className="blog-card-author-mark">
                        {author.charAt(0).toUpperCase()}
                    </span>
                    <span className="blog-card-author">{author}</span>
                </div>

                <div className="blog-card-footer">
                    <div className="blog-card-stats">
                        <span className={`blog-card-stat-like ${liked ? 'is-liked' : ''}`}>
                            <HeartIcon filled={liked} size={20} />
                            {blog.like_count ?? 0}
                        </span>
                    </div>

                    <div className="blog-card-actions">
                        <button className="blog-card-read" onClick={onClick}>
                            Chi tiết
                            <i className="fa-solid fa-arrow-right" />
                        </button>

                        {onLike && (
                            <button
                                className={`blog-card-like ${liked ? 'is-liked' : ''}`}
                                onClick={(e) => {
                                    e.stopPropagation()
                                    console.log('Đã bấm like, liked hiện tại:', liked)
                                    onLike()
                                }}    
                                aria-label={liked ? 'Bỏ thích' : 'Thích bài viết'}
                            >
                                <HeartIcon filled={liked} size={18} />
                            </button>
                        )}

                        {isOwner && (
                            <>
                                <button className="text-link" onClick={onEdit}>
                                    Sửa
                                </button>

                                <button
                                    className="text-link danger-link"
                                    onClick={onDelete}
                                >
                                    Xóa
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </article>
    )
}