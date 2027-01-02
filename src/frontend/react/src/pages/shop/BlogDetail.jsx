
import { useEffect, useState } from 'react'
import {
    getBlogDetail,
    getBlogs,
    getBlogStats,
    likeBlog,
    unlikeBlog
} from '../../services/blogService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import BlogComments from './comments/BlogComments.jsx'
import { triggerHeartEffect } from '../../utils/heartEffects.js'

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
    const [relatedPage, setRelatedPage] = useState(1)
    const [pageInput, setPageInput] = useState('1')
    const relatedPerPage = 5

    useEffect(() => {
        let active = true

        async function load() {
            try {
                setError('')
                setBlog(null)

                const [detail, list, stats] = await Promise.all([
                    getBlogDetail(blogId),
                    getBlogs({ page: 1, limit: 30 }),
                    getBlogStats(blogId)
                ])

                if (!active) return

                setBlog(detail)
                setLikeCount(Number(stats?.like_count ?? detail.like_count ?? 0))
                setLiked(getLikedSet().has(String(detail.blog_id)))

                setRelated(
                    (list.items || []).filter(
                        item => String(item.blog_id) !== String(blogId)
                    )
                )
                setRelatedPage(1)
                setPageInput('1')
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

    async function toggleLike(event) {
        const heartButton = event?.currentTarget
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
            triggerHeartEffect(heartButton, liked ? 'remove' : 'add')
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

    const relatedTotalPages = Math.max(1, Math.ceil(related.length / relatedPerPage))
    const safeRelatedPage = Math.min(relatedPage, relatedTotalPages)
    const visibleRelated = related.slice(
        (safeRelatedPage - 1) * relatedPerPage,
        safeRelatedPage * relatedPerPage
    )

    function goToRelatedPage() {
        const requestedPage = Number.parseInt(pageInput, 10)
        const nextPage = Number.isFinite(requestedPage)
            ? Math.min(relatedTotalPages, Math.max(1, requestedPage))
            : 1

        setRelatedPage(nextPage)
        setPageInput(String(nextPage))
    }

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

            <div className="blog-like-row">
                <button
                    type="button"
                    className={`blog-detail-like ${liked ? 'is-liked' : ''}`}
                    data-foury-heart="true"
                    onClick={toggleLike}
                    aria-pressed={liked}
                    aria-label={liked ? 'Bỏ thích bài viết' : 'Thích bài viết'}
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M20.8 4.8a5.4 5.4 0 0 0-7.6 0L12 6l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6l1.2 1.2L12 21l7.6-7.4 1.2-1.2a5.4 5.4 0 0 0 0-7.6Z" />
                    </svg>
                    <span>{liked ? 'Đã thích' : 'Yêu thích'}</span>
                    <span className="blog-detail-like-count">{likeCount}</span>
                </button>
            </div>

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

                    {related.length > relatedPerPage && (
                        <div className="blog-related-pagination">
                            <label htmlFor="blog-related-page-input">Đến trang</label>
                            <input
                                id="blog-related-page-input"
                                type="number"
                                min="1"
                                max={relatedTotalPages}
                                value={pageInput}
                                onChange={event => setPageInput(event.target.value)}
                                onKeyDown={event => {
                                    if (event.key === 'Enter') goToRelatedPage()
                                }}
                                aria-label="Nhập số trang bài viết liên quan"
                            />
                            <span className="blog-related-page-total">/ {relatedTotalPages}</span>
                            <button
                                type="button"
                                className="blog-related-page-go"
                                onClick={goToRelatedPage}
                            >
                                Đi
                            </button>
                        </div>
                    )}
                </section>
            )}
        </main>
    )
}
