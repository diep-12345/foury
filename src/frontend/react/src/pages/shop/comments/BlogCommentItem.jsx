import { resolveMediaUrl } from '../../../services/apiClient.js'

function relativeTime(value) {
    if (!value) return ''

    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ''

    const seconds = Math.floor(Math.abs(date.getTime() - Date.now()) / 1000)
    if (seconds < 10) return 'Vừa xong'

    const units = [
        { n: 31536000, s: 'năm' },
        { n: 2592000, s: 'tháng' },
        { n: 86400, s: 'ngày' },
        { n: 3600, s: 'giờ' },
        { n: 60, s: 'phút' },
        { n: 1, s: 'giây' }
    ]

    const unit = units.find(item => seconds >= item.n)
    return `${Math.floor(seconds / unit.n)} ${unit.s} trước`
}

export default function BlogCommentItem({
    comment,
    depth = 0,
    isOwnComment,
    isAuthenticated,
    replyCount = 0,
    repliesExpanded = false,
    onToggleReplies,
    onReply,
    onEdit,
    onDelete,
    children
}) {
    const name = comment.author?.full_name || comment.author?.username || 'Người dùng'

    return (
        <div className={`blog-comment-group ${depth ? 'nested-comment' : ''}`}>
            <article className="blog-comment">
                <div className="comment-avatar">
                    {comment.author?.avatar_url ? (
                        <img
                            src={resolveMediaUrl(comment.author.avatar_url)}
                            alt={name}
                        />
                    ) : (
                        <span>{name.charAt(0).toUpperCase()}</span>
                    )}
                </div>

                <div className="comment-body">
                    <div className="blog-comment-heading">
                        <strong>{name}</strong>
                        <span className="comment-role">Thành viên</span>
                        <time
                            dateTime={comment.created_at}
                            title={comment.created_at ? new Date(comment.created_at).toLocaleString('vi-VN') : ''}
                        >
                            {relativeTime(comment.created_at)}
                        </time>
                    </div>

                    <p className="blog-comment-content">{comment.content}</p>

                    <div className="blog-comment-actions">
                        {isAuthenticated && (
                            <button type="button" className="text-link" onClick={onReply}>
                                <svg className="blog-comment-icon" viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M9 14 4 9l5-5M4 9h9a7 7 0 0 1 7 7v3" />
                                </svg>
                                Trả lời
                            </button>
                        )}

                        {replyCount > 0 && (
                            <button
                                type="button"
                                className={`comment-replies-toggle ${repliesExpanded ? 'is-expanded' : ''}`}
                                onClick={onToggleReplies}
                                aria-expanded={repliesExpanded}
                            >
                                <svg className="blog-comment-icon" viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-1 2v-5.5A7.5 7.5 0 1 1 20 11.5Z" />
                                </svg>
                                {repliesExpanded ? 'Ẩn phản hồi' : `Xem ${replyCount} phản hồi`}
                                <svg className="blog-comment-icon blog-comment-chevron" viewBox="0 0 24 24" aria-hidden="true">
                                    <path d={repliesExpanded ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} />
                                </svg>
                            </button>
                        )}

                        {isAuthenticated && isOwnComment && (
                            <>
                                <button type="button" className="text-link" onClick={onEdit}>Sửa</button>
                                <button type="button" className="text-link danger-link" onClick={onDelete}>Xóa</button>
                            </>
                        )}
                    </div>
                </div>
            </article>

            {children && <div className="blog-comment-replies">{children}</div>}
        </div>
    )
}
