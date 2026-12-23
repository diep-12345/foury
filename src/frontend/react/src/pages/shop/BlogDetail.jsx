
import { useEffect, useState } from 'react'
import {
    getBlogDetail,
    getBlogs,
    likeBlog,
    unlikeBlog
} from '../../services/blogService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import BlogComments from './comments/BlogComments.jsx'

const LIKES_KEY = 'Foury-blog-likes'

function getLikedSet() {
    try {
        return new Set(
            JSON.parse(localStorage.getItem(LIKES_KEY) || '[]').map(String)
        )
    } catch {
        return new Set()
    }
}

function formatRelativeTime(dateString) {
    if (!dateString) return ''

    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return ''

    const diff = date.getTime() - Date.now()
    const seconds = Math.floor(Math.abs(diff) / 1000)

    if (seconds < 10) return 'Vừa xong'

    const units = [
        { value: 31536000, unit: 'year' },
        { value: 2592000, unit: 'month' },
        { value: 86400, unit: 'day' },
        { value: 3600, unit: 'hour' },
        { value: 60, unit: 'minute' },
        { value: 1, unit: 'second' }
    ]

    const selected = units.find(item => seconds >= item.value)

    return new Intl.RelativeTimeFormat('vi', { numeric: 'auto' })
        .format(
            diff > 0
                ? Math.floor(seconds / selected.value)
                : -Math.floor(seconds / selected.value),
            selected.unit
        )
}

function ArrowIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
        </svg>
    )
}

export default function BlogDetail({ blogId, onBack, onOpenBlog }) {
    const [blog, setBlog] = useState(null)
    const [related, setRelated] = useState([])
    const [liked, setLiked] = useState(false)
    const [likeCount, setLikeCount] = useState(0)
    const [error, setError] = useState('')
    const [showAllRelated, setShowAllRelated] = useState(false)

    useEffect(() => {
        let active = true

        async function load() {
            try {
                setError('')
                setBlog(null)

                const [detail, list] = await Promise.all([
                    getBlogDetail(blogId),
                    getBlogs({ page: 1, limit: 30 })
                ])

                if (!active) return

                setBlog(detail)
                setLikeCount(Number(detail.like_count || 0))
                setLiked(getLikedSet().has(String(detail.blog_id)))

                setRelated(
                    (list.items || []).filter(
                        item => String(item.blog_id) !== String(blogId)
                    )
                )
            } catch (e) {
                if (active) {
                    setError(e.message || 'Không thể tải bài viết.')
                }
            }
        }

        load()

        return () => {
            active = false
        }
    }, [blogId])

    async function toggleLike() {
        try {
            const result = liked
                ? await unlikeBlog(blogId)
                : await likeBlog(blogId)

            const stored = getLikedSet()
            const id = String(blogId)

            if (liked) {
                stored.delete(id)
            } else {
                stored.add(id)
            }

            localStorage.setItem(
                LIKES_KEY,
                JSON.stringify([...stored])
            )

            setLiked(!liked)

            setLikeCount(
                result?.like_count ??
                Math.max(0, likeCount + (liked ? -1 : 1))
            )
        } catch (e) {
            setError(e.message || 'Không thể cập nhật lượt thích.')
        }
    }

    if (!blog) {
        return (
            <main className="page-container blog-detail">
                <button className="back-link" onClick={onBack}>
                    ← Quay lại
                </button>
                <p>{error || 'Đang tải bài viết...'}</p>
            </main>
        )
    }

    const publishedAt = formatRelativeTime(blog.created_at)

    const visibleRelated = showAllRelated
        ? related
        : related.slice(0, 3)

    return (
        <main className="page-container blog-detail">
            <button className="back-link" onClick={onBack}>
                ← Quay lại tạp chí
            </button>

            <article className="blog-article">
                <header className="blog-detail-header">
                    <p className="section-eyebrow">
                        THE FOURY JOURNAL · STYLE STORIES
                    </p>

                    <h1>{blog.title}</h1>

                    <div className="blog-detail-byline">
                        <span>
                            {blog.author?.full_name || 'Cộng đồng Foury'}
                        </span>

                        {publishedAt && (
                            <time dateTime={blog.created_at}>
                                {publishedAt}
                            </time>
                        )}
                    </div>
                </header>

                {blog.thumbnail_url && (
                    <img
                        className="blog-cover"
                        src={resolveMediaUrl(blog.thumbnail_url)}
                        alt={blog.title}
                    />
                )}

                <div className="blog-content">
                    {blog.content}
                </div>
            </article>

            <div className="blog-discussion-divider">
                <span className="divider-line"></span>

                <div className="divider-content">
                    <span className="foury-star">✦</span>
                    <span>THẢO LUẬN CÙNG FOURY</span>
                </div>

                <span className="divider-line"></span>
            </div>

            <BlogComments blogId={blogId} />

            {visibleRelated.length > 0 && (
                <section className="blog-related">
                    <div className="blog-related-heading">
                        <div>
                            <p className="section-eyebrow">
                                KEEP EXPLORING
                            </p>
                            <h2>Những bài viết liên quan</h2>
                        </div>
                    </div>

                    <div className="blog-related-grid">
                        {visibleRelated.map(item => (
                            <button
                                type="button"
                                className="blog-related-card"
                                key={item.blog_id}
                                onClick={() => onOpenBlog?.(item.blog_id)}
                            >
                                <span className="blog-related-image">
                                    <img
                                        src={
                                            item.thumbnail_url
                                                ? resolveMediaUrl(item.thumbnail_url)
                                                : '/images/banners/inspiration-soft.svg'
                                        }
                                        alt={item.title}
                                    />
                                </span>

                                <span className="blog-related-copy">
                                    <span className="blog-related-label">
                                        THE FOURY JOURNAL
                                    </span>

                                    <strong className="blog-related-title">
                                        {item.title || 'Bài viết chưa có tiêu đề'}
                                    </strong>

                                    <span className="blog-related-read">
                                        Đọc tiếp
                                        <ArrowIcon />
                                    </span>
                                </span>
                            </button>
                        ))}
                    </div>

                    {related.length > 3 && (
                        <div className="blog-related-more-wrap">
                            <button
                                type="button"
                                className="blog-related-more"
                                onClick={() => setShowAllRelated(v => !v)}
                            >
                                <span>
                                    {showAllRelated
                                        ? 'Thu gọn'
                                        : 'Xem thêm'}
                                </span>

                                <span className={`blog-related-more-icon ${showAllRelated ? 'is-expanded' : ''}`}>
                                    <ArrowIcon />
                                </span>
                            </button>
                        </div>
                    )}
                </section>
            )}
        </main>
    )
}
