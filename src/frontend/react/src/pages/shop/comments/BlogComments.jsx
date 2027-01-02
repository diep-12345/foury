import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../../hooks/useAuth.js'
import {
    createBlogComment,
    deleteBlogComment,
    getBlogComments,
    updateBlogComment
} from '../../../services/blogService.js'
import BlogCommentItem from './BlogCommentItem.jsx'
import BlogCommentForm from './BlogCommentForm.jsx'
import './BlogComments.css'

const INITIAL_VISIBLE_COMMENTS = 3
const COMMENTS_PER_LOAD = 3

function buildTree(comments) {
    const map = new Map()
    const roots = []

    const sorted = [...comments].sort(
        (a, b) =>
            new Date(a.created_at).getTime() -
            new Date(b.created_at).getTime()
    )

    sorted.forEach(item => {
        map.set(String(item.comment_id), {
            ...item,
            replies: []
        })
    })

    sorted.forEach(item => {
        const node = map.get(String(item.comment_id))

        if (item.parent_id && map.has(String(item.parent_id))) {
            map.get(String(item.parent_id)).replies.push(node)
        } else {
            roots.push(node)
        }
    })

    return roots.sort(
        (a, b) =>
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime()
    )
}

function countReplies(comment) {
    return (comment.replies || []).reduce(
        (total, reply) => total + 1 + countReplies(reply),
        0
    )
}

export default function BlogComments({ blogId }) {
    const { user, isAuthenticated } = useAuth()

    const [comments, setComments] = useState([])
    const [content, setContent] = useState('')
    const [replyTo, setReplyTo] = useState(null)
    const [expandedReplies, setExpandedReplies] = useState(() => new Set())
    const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COMMENTS)
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)

    const load = useCallback(async () => {
        try {
            setError('')
            const result = await getBlogComments(blogId)
            setComments(result.items || [])
        } catch (e) {
            setError(e.message || 'Không thể tải bình luận.')
        }
    }, [blogId])

    useEffect(() => {
        setVisibleCount(INITIAL_VISIBLE_COMMENTS)
        setExpandedReplies(new Set())
        setReplyTo(null)
        setContent('')
        load()
    }, [load])

    const tree = useMemo(() => buildTree(comments), [comments])
    const visibleComments = tree.slice(0, visibleCount)
    const remainingComments = Math.max(0, tree.length - visibleComments.length)

    async function submit(e) {
        e.preventDefault()

        const value = content.trim()
        if (!value || busy) return

        setBusy(true)
        setError('')

        try {
            await createBlogComment(blogId, {
                content: value,
                parent_id: replyTo
            })

            setContent('')
            setReplyTo(null)
            await load()

            if (!replyTo) {
                setVisibleCount(current => Math.max(current, INITIAL_VISIBLE_COMMENTS))
            } else {
                setExpandedReplies(current => {
                    const next = new Set(current)
                    next.add(String(replyTo))
                    return next
                })
            }
        } catch (e) {
            setError(e.message || 'Không thể gửi bình luận.')
        } finally {
            setBusy(false)
        }
    }

    async function editComment(comment) {
        const value = window.prompt('Chỉnh sửa bình luận', comment.content)
        if (value === null || !value.trim()) return

        try {
            await updateBlogComment(comment.comment_id, {
                content: value.trim()
            })
            await load()
        } catch (e) {
            setError(e.message || 'Không thể sửa bình luận.')
        }
    }

    async function removeComment(comment) {
        if (!window.confirm('Xóa bình luận này?')) return

        try {
            await deleteBlogComment(comment.comment_id)

            if (String(replyTo) === String(comment.comment_id)) {
                setReplyTo(null)
                setContent('')
            }

            await load()
        } catch (e) {
            setError(e.message || 'Không thể xóa bình luận.')
        }
    }

    function toggleReplies(commentId) {
        const id = String(commentId)
        setExpandedReplies(current => {
            const next = new Set(current)
            if (next.has(id)) next.delete(id)
            else next.add(id)
            return next
        })
    }

    function renderComment(comment, depth = 0) {
        const own = Number(user?.user_id) === Number(comment.user_id)
        const id = String(comment.comment_id)
        const replyCount = countReplies(comment)
        const repliesExpanded = expandedReplies.has(id)

        return (
            <BlogCommentItem
                key={comment.comment_id}
                comment={comment}
                depth={depth}
                isOwnComment={own}
                isAuthenticated={isAuthenticated}
                replyCount={replyCount}
                repliesExpanded={repliesExpanded}
                onToggleReplies={() => toggleReplies(comment.comment_id)}
                onReply={() => {
                    setReplyTo(String(replyTo) === id ? null : comment.comment_id)
                    setContent('')
                }}
                onEdit={() => editComment(comment)}
                onDelete={() => removeComment(comment)}
            >
                {repliesExpanded && comment.replies?.map(reply =>
                    renderComment(reply, depth + 1)
                )}

                {String(replyTo) === id && (
                    <BlogCommentForm
                        user={user}
                        content={content}
                        setContent={setContent}
                        submitting={busy}
                        replyName={comment.author?.full_name || 'người dùng này'}
                        onSubmit={submit}
                        onCancel={() => {
                            setReplyTo(null)
                            setContent('')
                        }}
                        isReply
                    />
                )}
            </BlogCommentItem>
        )
    }

    return (
        <section className="blog-comments">
            <div className="blog-comments-header">
                <div>
                    <p className="section-eyebrow">THE FOURY COMMUNITY</p>
                    <h2>Bình luận</h2>
                </div>
                <span className="blog-comments-count">
                    {comments.length} bình luận
                </span>
            </div>

            {isAuthenticated ? (
                !replyTo && (
                    <BlogCommentForm
                        user={user}
                        content={content}
                        setContent={setContent}
                        submitting={busy}
                        onSubmit={submit}
                    />
                )
            ) : (
                <div className="blog-comments-login">
                    <svg className="blog-comment-empty-icon" viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="12" cy="8" r="4" />
                        <path d="M4 21a8 8 0 0 1 16 0" />
                    </svg>
                    <p>Đăng nhập để tham gia thảo luận cùng Foury.</p>
                </div>
            )}

            {error && <p className="form-error">{error}</p>}

            <div className="blog-comment-list">
                {visibleComments.length ? (
                    visibleComments.map(item => renderComment(item))
                ) : (
                    <div className="blog-comments-empty">
                        <svg className="blog-comment-empty-icon" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-1 2v-5.5A7.5 7.5 0 1 1 20 11.5Z" />
                            <path d="M8 9h8M8 13h5" />
                        </svg>
                        <p>Chưa có bình luận nào.</p>
                        <span>Hãy là người đầu tiên chia sẻ cảm nghĩ của bạn.</span>
                    </div>
                )}
            </div>

            {remainingComments > 0 && (
                <button
                    type="button"
                    className="blog-comments-load-more"
                    onClick={() => setVisibleCount(current => current + COMMENTS_PER_LOAD)}
                >
                    Xem thêm bình luận ({remainingComments})
                    <svg className="blog-comment-icon blog-comment-chevron" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="m6 9 6 6 6-6" />
                    </svg>
                </button>
            )}

            {visibleCount > INITIAL_VISIBLE_COMMENTS && tree.length > INITIAL_VISIBLE_COMMENTS && (
                <button
                    type="button"
                    className="blog-comments-collapse"
                    onClick={() => setVisibleCount(INITIAL_VISIBLE_COMMENTS)}
                >
                    Thu gọn bình luận
                    <svg className="blog-comment-icon blog-comment-chevron" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="m6 15 6-6 6 6" />
                    </svg>
                </button>
            )}
        </section>
    )
}
