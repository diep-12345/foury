import { useEffect, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { createReview, getProductReviews, uploadReviewImages, updateReview, deleteReview } from '../../services/reviewService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'

export default function ReviewList({ productId }) {
    const { isAuthenticated, user } = useAuth()
    const [data, setData] = useState({ items: [], total: 0, average_rating: 0 })
    const [rating, setRating] = useState(5)
    const [content, setContent] = useState('')
    const [orderItemId, setOrderItemId] = useState('')
    const [files, setFiles] = useState([])
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [busy, setBusy] = useState(false)
    async function load() { try { setData(await getProductReviews(productId, { page: 1, limit: 20, sort: 'newest' })) } catch (e) { setError(e.message) } }
    useEffect(() => { load() }, [productId])
    async function submit(e) {
        e.preventDefault(); setBusy(true); setError(''); setNotice('')
        try {
            const review = await createReview(productId, { order_item_id: Number(orderItemId), rating, content, image_urls: [] })
            if (files.length) await uploadReviewImages(review.review_id, files)
            setContent(''); setOrderItemId(''); setFiles([]); setNotice('Đã gửi đánh giá.'); await load()
        } catch (e) { setError(e.message) } finally { setBusy(false) }
    }
    async function editReview(item) {
        const nextContent = window.prompt('Chỉnh sửa nhận xét', item.content || '')
        if (nextContent === null) return
        const nextRating = window.prompt('Số sao (1–5)', String(item.rating))
        if (nextRating === null) return
        try { await updateReview(item.review_id, { content: nextContent, rating: Number(nextRating) }); await load() }
        catch (e) { setError(e.message) }
    }
    async function removeReview(id) {
        if (!window.confirm('Ẩn đánh giá này?')) return
        try { await deleteReview(id); await load() } catch (e) { setError(e.message) }
    }
    return <section className="review-section"><div className="section-heading"><div><p className="section-eyebrow">CUSTOMER VOICES</p><h2>Đánh giá sản phẩm</h2></div><strong>{Number(data.average_rating || 0).toFixed(1)} / 5 · {data.total || 0} đánh giá</strong></div>
        {isAuthenticated && <form className="review-form" onSubmit={submit}><h3>Viết đánh giá</h3><label>Mã sản phẩm trong đơn hàng đã giao<input type="number" min="1" value={orderItemId} onChange={e => setOrderItemId(e.target.value)} required /></label><label>Số sao<select value={rating} onChange={e => setRating(Number(e.target.value))}>{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} sao</option>)}</select></label><label>Nhận xét<textarea value={content} onChange={e => setContent(e.target.value)} maxLength="2000" /></label><label>Ảnh (tối đa 5)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => setFiles(Array.from(e.target.files || []).slice(0,5))} /></label><button className="primary-button" disabled={busy}>{busy ? 'Đang gửi...' : 'Gửi đánh giá'}</button></form>}
        {error && <p className="form-error">{error}</p>}{notice && <p className="form-success">{notice}</p>}
        <div className="review-list">{(data.items || []).map(item => <article className="review-card" key={item.review_id}><strong>{item.user_name}</strong><span>{'★'.repeat(item.rating)}{'☆'.repeat(5-item.rating)}</span><p>{item.content}</p><div className="review-images">{(item.images || []).map(image => <img key={image.image_id} src={resolveMediaUrl(image.image_url)} alt="Ảnh đánh giá" />)}</div>{Number(user?.user_id) === Number(item.user_id) && <div className="button-row"><button className="text-link" onClick={() => editReview(item)}>Sửa đánh giá</button><button className="text-link danger-link" onClick={() => removeReview(item.review_id)}>Ẩn đánh giá</button></div>}</article>)}{!data.items?.length && <p className="empty-inline">Chưa có đánh giá cho sản phẩm này.</p>}</div>
    </section>
}
