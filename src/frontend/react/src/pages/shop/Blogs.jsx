import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth.js'
import {
    createBlog,
    deleteBlog,
    getBlogs,
    getBlogStats,
    likeBlog,
    unlikeBlog,
    updateBlog
} from '../../services/blogService.js'
import BlogCard from '../../components/shop/BlogCard.jsx'
import LoginRequiredModal from '../../components/common/LoginRequiredModal.jsx'
import '../../styles/Blog.css'
import { triggerHeartEffect } from '../../utils/heartEffects.js'

const LIKES_KEY = 'Foury-blog-likes'
const LIMIT = 12

function readLikes() {
    try {
        return new Set(
            JSON.parse(localStorage.getItem(LIKES_KEY) || '[]').map(String)
        )
    } catch {
        return new Set()
    }
}

export default function Blogs({ onOpenBlog, onOpenAuth }) {
    const { isAuthenticated, user } = useAuth()

    const [items, setItems] = useState([])
    const [likedIds, setLikedIds] = useState(readLikes)
    const [error, setError] = useState('')
    const [formOpen, setFormOpen] = useState(false)
    const [form, setForm] = useState({
        title: '',
        content: '',
        cover_image: null
    })
    const [busy, setBusy] = useState(false)
    const [filterBusy, setFilterBusy] = useState(false)
    const [total, setTotal] = useState(0)
    const [page, setPage] = useState(1)
    const [pageInput, setPageInput] = useState('1')
    const [showLoginModal, setShowLoginModal] = useState(false)

    const [keyword, setKeyword] = useState('')
    const [dateFrom, setDateFrom] = useState('')
    const [dateTo, setDateTo] = useState('')
    const [authorName, setAuthorName] = useState('')

    const [appliedFilters, setAppliedFilters] = useState({
        keyword: '',
        author_name: '',
        start_date: '',
        end_date: ''
    })

    async function load(pageNum = page, filters = appliedFilters) {
        setFilterBusy(true)
        setError('')

        try {
            const params = {
                page: pageNum,
                limit: LIMIT,
                keyword: filters.keyword || undefined,
                author_name: filters.author_name || undefined,
                start_date: filters.start_date || undefined,
                end_date: filters.end_date || undefined
            }

            const result = await getBlogs(params)
            const loadedItems = result.items || []

            const itemsWithStats = await Promise.all(
                loadedItems.map(async item => {
                    try {
                        const stats = await getBlogStats(item.blog_id)

                        return {
                            ...item,
                            like_count: Number(
                                stats.like_count ?? item.like_count ?? 0
                            ),
                            comment_count: Number(
                                stats.comment_count ??
                                stats.comments_count ??
                                item.comment_count ??
                                0
                            )
                        }
                    } catch {
                        return {
                            ...item,
                            like_count: Number(item.like_count || 0),
                            comment_count: Number(item.comment_count || 0)
                        }
                    }
                })
            )

            setItems(itemsWithStats)
            setTotal(result.total || 0)
        } catch (e) {
            setError(e.message || 'Không thể tải bài viết.')
        } finally {
            setFilterBusy(false)
        }
    }

    useEffect(() => {
        load(page, appliedFilters)
    }, [page, appliedFilters])

    const totalPages = Math.max(1, Math.ceil(total / LIMIT))

    useEffect(() => {
        setPageInput(String(page))
    }, [page])

    function applyFilters(e) {
        e.preventDefault()

        if (dateFrom && dateTo && dateFrom > dateTo) {
            setError('Ngày bắt đầu không được lớn hơn ngày kết thúc.')
            return
        }

        setError('')
        setPage(1)

        setAppliedFilters({
            keyword: keyword.trim(),
            author_name: authorName.trim(),
            start_date: dateFrom,
            end_date: dateTo
        })
    }

    function resetFilters() {
        setKeyword('')
        setDateFrom('')
        setDateTo('')
        setAuthorName('')
        setPage(1)

        setAppliedFilters({
            keyword: '',
            author_name: '',
            start_date: '',
            end_date: ''
        })
    }

    async function submit(e) {
        e.preventDefault()

        if (!isAuthenticated) {
            setShowLoginModal(true)
            return
        }

        if (busy) return

        setBusy(true)
        setError('')

        try {
            await createBlog(form)

            setForm({
                title: '',
                content: '',
                cover_image: null
            })

            setFormOpen(false)
            setPage(1)

            await load(1)
        } catch (e) {
            setError(e.message || 'Không thể đăng bài.')
        } finally {
            setBusy(false)
        }
    }

    async function toggleLike(blog, event) {
        const heartButton = event?.currentTarget
        if (!isAuthenticated) {
            setShowLoginModal(true)
            return
        }

        const id = String(blog.blog_id)
        const liked = likedIds.has(id)

        try {
            const result = liked
                ? await unlikeBlog(blog.blog_id)
                : await likeBlog(blog.blog_id)

            setLikedIds(current => {
                const next = new Set(current)

                if (liked) {
                    next.delete(id)
                } else {
                    next.add(id)
                }

                localStorage.setItem(
                    LIKES_KEY,
                    JSON.stringify([...next])
                )

                return next
            })

            setItems(current => current.map(item =>
                String(item.blog_id) === id
                    ? {
                        ...item,
                        like_count: result?.like_count ??
                            Math.max(
                                0,
                                (item.like_count || 0) +
                                (liked ? -1 : 1)
                            )
                    }
                    : item
            ))
            triggerHeartEffect(heartButton, liked ? 'remove' : 'add')
        } catch (e) {
            setError(e.message || 'Không thể cập nhật lượt thích.')
        }
    }

    function openComments(blog) {
        if (!isAuthenticated) {
            setShowLoginModal(true)
            return
        }

        onOpenBlog?.(blog.blog_id)
    }

    async function edit(blog) {
        const title = window.prompt(
            'Tiêu đề bài viết',
            blog.title
        )

        if (title === null) return

        const content = window.prompt(
            'Nội dung bài viết',
            blog.content
        )

        if (content === null) return

        if (!title.trim() || !content.trim()) {
            setError('Tiêu đề và nội dung không được để trống.')
            return
        }

        try {
            await updateBlog(blog.blog_id, {
                title: title.trim(),
                content: content.trim()
            })

            await load()
        } catch (e) {
            setError(e.message || 'Không thể cập nhật bài viết.')
        }
    }

    async function remove(blog) {
        if (!window.confirm('Xóa bài viết này?')) return

        try {
            await deleteBlog(blog.blog_id)
            await load()
        } catch (e) {
            setError(e.message || 'Không thể xóa bài viết.')
        }
    }

    return (
        <main className="page-container blog-page">
            <header className="blog-hero">
                <p className="section-eyebrow">
                    THE FOURY JOURNAL
                </p>

                <h1>Nhật kí mặc đẹp</h1>

                <p>
                    Nơi chia sẻ những mẩu chuyện nhỏ từ tủ đồ của bạn.
                </p>

                <span className="blog-hero-line" />
            </header>

            <div className="blog-toolbar">
                <div>
                    <p className="blog-toolbar-kicker">
                        GÓC NHÌN FOURY
                    </p>

                    <h2>Khám phá góc nhìn mới</h2>
                </div>

                {!formOpen && (
                    <button
                        className="primary-button"
                        onClick={() => {
                            if (!isAuthenticated) {
                                setShowLoginModal(true)
                                return
                            }

                            setFormOpen(true)
                        }}
                    >
                        ＋ Viết bài mới
                    </button>
                )}
            </div>

            {formOpen && (
                <form
                    className="blog-editor"
                    onSubmit={submit}
                >
                    <h2>Chia sẻ câu chuyện của bạn</h2>

                    <label>
                        Tiêu đề

                        <input
                            required
                            maxLength={200}
                            value={form.title}
                            onChange={e =>
                                setForm({
                                    ...form,
                                    title: e.target.value
                                })
                            }
                        />
                    </label>

                    <label>
                        Nội dung

                        <textarea
                            required
                            rows="7"
                            value={form.content}
                            onChange={e =>
                                setForm({
                                    ...form,
                                    content: e.target.value
                                })
                            }
                        />
                    </label>

                    <label>
                        Ảnh bìa

                        <input
                            type="file"
                            accept="image/*"
                            onChange={e =>
                                setForm({
                                    ...form,
                                    cover_image:
                                        e.target.files?.[0] || null
                                })
                            }
                        />
                    </label>

                    <div className="blog-editor-actions">
                        <button
                            className="primary-button"
                            disabled={busy}
                        >
                            {busy
                                ? 'Đang đăng...'
                                : 'Đăng bài viết'}
                        </button>

                        <button
                            type="button"
                            className="filter-reset"
                            disabled={busy}
                            onClick={() => {
                                setForm({
                                    title: '',
                                    content: '',
                                    cover_image: null
                                })

                                setFormOpen(false)
                                setError('')
                            }}
                        >
                            Hủy
                        </button>
                    </div>
                </form>
            )}

            {error && (
                <p className="form-error">{error}</p>
            )}

            <section className="blog-filter-panel">
                <div className="blog-filter-heading">
                    <span>BỘ LỌC BÀI VIẾT</span>
                </div>

                <form
                    className="filter-row"
                    onSubmit={applyFilters}
                >
                    <label>
                        Từ khóa

                        <input
                            value={keyword}
                            onChange={e => setKeyword(e.target.value)}
                            placeholder="Nhập tiêu đề hoặc nội dung..."
                        />
                    </label>

                    <label>
                        Từ ngày

                        <input
                            type="date"
                            value={dateFrom}
                            onChange={e => setDateFrom(e.target.value)}
                        />
                    </label>

                    <label>
                        Đến ngày

                        <input
                            type="date"
                            value={dateTo}
                            min={dateFrom || undefined}
                            onChange={e => setDateTo(e.target.value)}
                        />
                    </label>

                    <label>
                        Tên tác giả

                        <input
                            type="text"
                            value={authorName}
                            onChange={e => setAuthorName(e.target.value)}
                            placeholder="Nhập tên tác giả..."
                        />
                    </label>

                    <div className="blog-filter-actions">
                        <button
                            type="submit"
                            className="primary-button"
                            disabled={filterBusy}
                        >
                            {filterBusy
                                ? 'Đang lọc...'
                                : 'Lọc bài viết'}
                        </button>

                        <button
                            type="button"
                            className="filter-reset"
                            onClick={resetFilters}
                            disabled={filterBusy}
                        >
                            Đặt lại
                        </button>
                    </div>
                </form>
            </section>

            <div className="blog-results-heading">
                <span>{total} BÀI VIẾT</span>
            </div>

            {filterBusy && items.length === 0 && (
                <p>Đang tải bài viết...</p>
            )}

            <div className="blog-grid">
                {items.map(blog => (
                    <BlogCard
                        key={blog.blog_id}
                        blog={blog}
                        onClick={() =>
                            onOpenBlog?.(blog.blog_id)
                        }
                        onLike={(event) => toggleLike(blog, event)}
                        onComment={() => openComments(blog)}
                        onEdit={() => edit(blog)}
                        onDelete={() => remove(blog)}
                        liked={likedIds.has(
                            String(blog.blog_id)
                        )}
                        isOwner={
                            Number(user?.user_id) ===
                            Number(blog.user_id)
                        }
                    />
                ))}
            </div>

            {totalPages > 1 && (
                <nav className="blog-pagination-new" aria-label="Phân trang">
                    <span className="blog-pagination-label">
                        Đi tới trang
                    </span>

                    <div className="blog-page-input-wrapper">
                        <button
                            type="button"
                            className="blog-page-arrow"
                            disabled={page <= 1 || filterBusy}
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            aria-label="Trang trước"
                        >
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M15 18l-6-6 6-6" />
                            </svg>
                        </button>

                        <input
                            type="number"
                            className="blog-page-input"
                            min="1"
                            max={totalPages}
                            value={pageInput}
                            onChange={e => setPageInput(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter') {
                                    const target = Math.min(
                                        totalPages,
                                        Math.max(1, Number(pageInput) || 1)
                                    )
                                    setPage(target)
                                }
                            }}
                            aria-label="Số trang"
                        />

                        <button
                            type="button"
                            className="blog-page-arrow"
                            disabled={page >= totalPages || filterBusy}
                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                            aria-label="Trang sau"
                        >
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M9 18l6-6-6-6" />
                            </svg>
                        </button>
                    </div>

                    <span className="blog-page-total">
                        / {totalPages}
                    </span>

                    <button
                        type="button"
                        className="blog-page-go"
                        disabled={filterBusy}
                        onClick={() => {
                            const target = Math.min(
                                totalPages,
                                Math.max(1, Number(pageInput) || 1)
                            )
                            setPage(target)
                        }}
                    >
                        Đi
                    </button>
                </nav>
            )}

            {!items.length && !filterBusy && !error && (
                <div className="blog-empty">
                    <i className="fa-regular fa-bookmark" />

                    <h3>Không tìm thấy bài viết phù hợp</h3>

                    <p>
                        Thử thay đổi từ khóa hoặc điều kiện lọc nhé.
                    </p>
                </div>
            )}

            <LoginRequiredModal
                isOpen={showLoginModal}
                onClose={() => setShowLoginModal(false)}
                onLogin={() => {
                    setShowLoginModal(false)
                    onOpenAuth?.()
                }}
                title="Đăng nhập để tiếp tục"
                message="Vui lòng đăng nhập tài khoản Foury để thích, bình luận và chia sẻ bài viết."
            />
        </main>
    )
}
