
export default function BlogCommentForm({
    user,
    content,
    setContent,
    submitting,
    onSubmit,
    onCancel,
    replyName,
    isReply = false
}) {
    return (
        <form
            className={`blog-comments-form ${isReply ? 'blog-inline-reply' : ''}`}
            onSubmit={onSubmit}
        >
            <div className="blog-comment-form-heading">
                <strong>
                    {isReply
                        ? `Trả lời ${replyName}`
                        : 'Chia sẻ suy nghĩ của bạn'}
                </strong>

                {isReply && (
                    <button
                        type="button"
                        className="text-link"
                        onClick={onCancel}
                    >
                        Hủy
                    </button>
                )}
            </div>

            <textarea
                rows={isReply ? 3 : 4}
                required
                value={content}
                onChange={e => setContent(e.target.value)}
                placeholder={
                    isReply
                        ? `Viết câu trả lời cho ${replyName}...`
                        : `Xin chào ${user?.full_name || 'bạn'}, hãy chia sẻ cảm nghĩ của mình...`
                }
            />

            <div className="blog-comments-form-footer">
                {!isReply && (
                    <span>Hãy chia sẻ ý kiến một cách văn minh.</span>
                )}

                <button
                    type="submit"
                    className="primary-button"
                    disabled={!content.trim() || submitting}
                >
                    {submitting
                        ? 'Đang gửi...'
                        : isReply
                            ? 'Gửi trả lời'
                            : 'Gửi bình luận'}

                    <i className="fa-solid fa-arrow-right" />
                </button>
            </div>
        </form>
    )
}
