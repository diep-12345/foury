import { useCallback, useEffect, useMemo, useState } from 'react'
import { getMyReviews, getPendingReviews } from '../../services/reviewService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import '../../styles/Reviews.css'

export default function Reviews({ onOpenProduct }) {
    const [filter, setFilter] = useState('reviewed')
    const [reviewed, setReviewed] = useState([])
    const [pending, setPending] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const loadReviews = useCallback(async () => {
        setLoading(true)
        setError('')

        try {
            const [reviewedResponse, pendingResponse] = await Promise.all([
                getMyReviews(),
                getPendingReviews(),
            ])
            setReviewed(Array.isArray(reviewedResponse?.items) ? reviewedResponse.items : [])
            setPending(Array.isArray(pendingResponse?.items) ? pendingResponse.items : [])
        } catch (err) {
            setError(err.message || 'Không thể tải danh sách đánh giá.')
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        Promise.resolve().then(loadReviews)
    }, [loadReviews])

    useEffect(() => {
        const refresh = () => loadReviews()
        window.addEventListener('foury:review-updated', refresh)
        window.addEventListener('focus', refresh)
        return () => {
            window.removeEventListener('foury:review-updated', refresh)
            window.removeEventListener('focus', refresh)
        }
    }, [loadReviews])

    const items = filter === 'reviewed' ? reviewed : pending

    const emptyContent = useMemo(() => filter === 'reviewed'
        ? ['Bạn chưa có đánh giá nào', 'Những đánh giá bạn gửi cho sản phẩm đã mua sẽ được lưu tại đây.']
        : ['Không có sản phẩm chờ đánh giá', 'Các sản phẩm đã mua và giao thành công nhưng chưa được đánh giá sẽ xuất hiện tại đây.'], [filter])

    return (
        <div className="my-reviews-panel">
            <header className="my-reviews-header">
                <div className="my-reviews-heading-icon"><i className="fa-regular fa-star" /></div>
                <div>
                    <h2>Đánh giá của tôi</h2>
                    <p>Xem và quản lý các đánh giá sản phẩm đã mua.</p>
                </div>
            </header>

            <div className="my-reviews-filters" role="tablist" aria-label="Lọc trạng thái đánh giá">
                <button type="button" role="tab" aria-selected={filter === 'reviewed'} className={filter === 'reviewed' ? 'active' : ''} onClick={() => setFilter('reviewed')}>Đã đánh giá ({reviewed.length})</button>
                <button type="button" role="tab" aria-selected={filter === 'pending'} className={filter === 'pending' ? 'active' : ''} onClick={() => setFilter('pending')}>Chưa đánh giá ({pending.length})</button>
            </div>

            {loading ? (
                <div className="my-reviews-empty"><p>Đang tải danh sách đánh giá...</p></div>
            ) : error ? (
                <div className="my-reviews-empty my-reviews-error"><h3>Không tải được dữ liệu</h3><p>{error}</p><button type="button" onClick={loadReviews}>Thử lại</button></div>
            ) : items.length === 0 ? (
                <div className="my-reviews-empty">
                    <div className="my-reviews-empty-icon"><i className={filter === 'reviewed' ? 'fa-regular fa-star' : 'fa-regular fa-clipboard'} /></div>
                    <h3>{emptyContent[0]}</h3><p>{emptyContent[1]}</p>
                </div>
            ) : (
                <div className="my-reviews-list">
                    {items.map(item => (
                        <article
                            className={`my-review-card ${filter === 'reviewed' ? 'is-editable' : ''}`}
                            key={filter === 'reviewed' ? item.review_id : item.order_item_id}
                            onClick={filter === 'reviewed' && item.product_id ? () => onOpenProduct?.(item.product_id, item.order_item_id) : undefined}
                            onKeyDown={filter === 'reviewed' && item.product_id ? event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpenProduct?.(item.product_id, item.order_item_id) } } : undefined}
                            role={filter === 'reviewed' && item.product_id ? 'button' : undefined}
                            tabIndex={filter === 'reviewed' && item.product_id ? 0 : undefined}
                            aria-label={filter === 'reviewed' ? `Xem sản phẩm và quản lý đánh giá ${item.product_name}` : undefined}
                        >
                            <img src={resolveMediaUrl(item.image_url)} alt={item.product_name} onError={event => { event.currentTarget.style.visibility = 'hidden' }} />
                            <div className="my-review-card-content">
                                <h3>{item.product_name}</h3>
                                <p className="my-review-variant">{item.variant_info} · Số lượng: {item.quantity}</p>
                                {filter === 'reviewed' ? (
                                    <>
                                        <div className="my-review-stars" aria-label={`${item.rating} sao`}>{'★'.repeat(Number(item.rating) || 0)}<span>{'★'.repeat(5 - (Number(item.rating) || 0))}</span></div>
                                        {item.content && <p className="my-review-comment">{item.content}</p>}
                                        <span className={`my-review-status ${item.status === 'visible' ? 'visible' : 'hidden'}`}>{item.status === 'visible' ? 'Đã đăng' : 'Đang ẩn'}</span>
                                        <span className="my-review-edit-hint">Nhấn để mở sản phẩm và quản lý đánh giá</span>
                                    </>
                                ) : <span className="my-review-status pending">Chờ đánh giá</span>}
                            </div>
                            {filter === 'reviewed' && item.product_id && (
                                <span className="my-review-open-icon" aria-hidden="true">
                                    <i className="fa-solid fa-chevron-right" />
                                </span>
                            )}
                        </article>
                    ))}
                </div>
            )}


        </div>
    )
}
