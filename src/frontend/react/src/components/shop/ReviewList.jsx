
import { useEffect, useMemo, useState, useCallback } from 'react'
import { useAuth } from '../../hooks/useAuth.js'
import {
    createReview,
    getProductReviews,
    uploadReviewImages,
    updateReview,
    deleteReview,
} from '../../services/reviewService.js'
import { getMyOrders } from '../../services/orderService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import ReviewImageViewer from './ReviewImageViewer.jsx'

function extractItems(response) {
    if (Array.isArray(response?.items)) return response.items
    if (Array.isArray(response?.orders)) return response.orders
    if (Array.isArray(response?.data?.items)) return response.data.items
    if (Array.isArray(response?.data?.orders)) return response.data.orders
    return Array.isArray(response) ? response : []
}

export default function ReviewList({ productId, productName, productImage }) {
    const { isAuthenticated, user } = useAuth()

    const [data, setData] = useState({
        items: [],
        total: 0,
        average_rating: 0,
    })
    
    const [deliveredOrders, setDeliveredOrders] = useState([])
    const [rating, setRating] = useState(5)
    const [content, setContent] = useState('')
    const [orderItemId, setOrderItemId] = useState('')
    const [files, setFiles] = useState([])
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [busy, setBusy] = useState(false)
    const [eligibilityLoading, setEligibilityLoading] = useState(false)

    const [viewer, setViewer] = useState(null)
    const [editingReview, setEditingReview] = useState(null)
    const [editRating, setEditRating] = useState(5)
    const [editContent, setEditContent] = useState('')
    const [editFiles, setEditFiles] = useState([])
    const [removedImageIds, setRemovedImageIds] = useState([])

    const closeViewer = useCallback(() => {
        setViewer(null)
    }, [])

    const changeViewerImage = useCallback((index) => {
        setViewer(previous => {
            if (!previous) return null
            return { ...previous, activeIndex: index }
        })
    }, [])

    function openViewer(images, index) {
        setViewer({
            images,
            activeIndex: index,
        })
    }

    async function loadReviews() {
        const response = await getProductReviews(productId, {
            page: 1,
            limit: 100,
            sort: 'newest',
        })
        setData(response)
        return response
    }

    async function loadDeliveredOrders() {
        if (!isAuthenticated) {
            setDeliveredOrders([])
            return
        }

        setEligibilityLoading(true)

        try {
            const firstResponse = await getMyOrders({
                status: 'delivered',
                page: 1,
                limit: 100,
            })

            const firstItems = extractItems(firstResponse)
            const total = Number(
                firstResponse?.total ??
                firstResponse?.data?.total ??
                firstItems.length
            )

            const pageCount = Math.max(1, Math.ceil(total / 100))
            let allOrders = [...firstItems]

            for (let page = 2; page <= pageCount; page += 1) {
                const response = await getMyOrders({
                    status: 'delivered',
                    page,
                    limit: 100,
                })

                allOrders = allOrders.concat(extractItems(response))
            }

            setDeliveredOrders(
                allOrders.filter(order => order.status === 'delivered')
            )
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                err.message ||
                'Không thể kiểm tra điều kiện đánh giá.'
            )
            setDeliveredOrders([])
        } finally {
            setEligibilityLoading(false)
        }
    }

    useEffect(() => {
        let active = true

        async function load() {
            setError('')

            try {
                const response = await getProductReviews(productId, {
                    page: 1,
                    limit: 100,
                    sort: 'newest',
                })

                if (active) setData(response)

                if (isAuthenticated) {
                    const firstResponse = await getMyOrders({
                        status: 'delivered',
                        page: 1,
                        limit: 100,
                    })

                    const firstItems = extractItems(firstResponse)

                    const total = Number(
                        firstResponse?.total ??
                        firstResponse?.data?.total ??
                        firstItems.length
                    )

                    const pageCount = Math.max(1, Math.ceil(total / 100))
                    let allOrders = [...firstItems]

                    for (let page = 2; page <= pageCount; page += 1) {
                        const orderResponse = await getMyOrders({
                            status: 'delivered',
                            page,
                            limit: 100,
                        })

                        allOrders = allOrders.concat(
                            extractItems(orderResponse)
                        )
                    }

                    if (active) {
                        setDeliveredOrders(
                            allOrders.filter(
                                order => order.status === 'delivered'
                            )
                        )
                    }
                } else if (active) {
                    setDeliveredOrders([])
                }
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.detail ||
                        err.message ||
                        'Không thể tải thông tin đánh giá.'
                    )
                }
            }
        }

        load()

        return () => {
            active = false
        }
    }, [productId, isAuthenticated])

    const purchasedOrderItems = useMemo(
        () => deliveredOrders.flatMap(order =>
            (Array.isArray(order.items) ? order.items : [])
                .filter(item => Number(item.product_id) === Number(productId))
                .map(item => ({
                    ...item,
                    order_id: order.order_id,
                }))
        ),
        [deliveredOrders, productId]
    )

    const eligibleOrderItems = useMemo(() => {
        const reviewedOrderItemIds = new Set(
            (data.items || []).map(item => Number(item.order_item_id))
        )

        return purchasedOrderItems.filter(item =>
            item.order_item_id &&
            !reviewedOrderItemIds.has(Number(item.order_item_id))
        )
    }, [purchasedOrderItems, data.items])

    async function submit(event) {
        event.preventDefault()

        if (!orderItemId) {
            setError('Vui lòng chọn sản phẩm trong đơn hàng đã giao.')
            return
        }

        setBusy(true)
        setError('')
        setNotice('')

        try {
            const review = await createReview(productId, {
                order_item_id: Number(orderItemId),
                rating,
                content,
                image_urls: [],
            })

            if (files.length) {
                await uploadReviewImages(review.review_id, files)
            }

            setContent('')
            setOrderItemId('')
            setFiles([])
            setRating(5)
            setNotice('Đã gửi đánh giá.')

            await loadReviews()
            await loadDeliveredOrders()
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                err.message ||
                'Không thể gửi đánh giá.'
            )
        } finally {
            setBusy(false)
        }
    }

    function editReview(item) {
        setEditingReview(item)
        setEditRating(Number(item.rating) || 5)
        setEditContent(item.content || '')
        setEditFiles([])
        setRemovedImageIds([])
        setError('')
        setNotice('')
    }

    function handleEditFiles(event) {
        const selected = Array.from(event.target.files || [])
        const existingCount = (editingReview?.images || []).filter(image => !removedImageIds.includes(image.image_id)).length
        const remaining = Math.max(0, 5 - existingCount - editFiles.length)
        const valid = []
        let message = ''

        selected.forEach(file => {
            if (!file.type.startsWith('image/')) message = 'Vui lòng chỉ chọn tệp hình ảnh.'
            else if (file.size > 5 * 1024 * 1024) message = 'Mỗi ảnh không được vượt quá 5MB.'
            else if (valid.length < remaining) valid.push(file)
            else message = `Chỉ có thể thêm tối đa ${remaining} ảnh nữa.`
        })

        setError(message)
        setEditFiles(current => [...current, ...valid])
        event.target.value = ''
    }

    async function saveEditedReview(event) {
        event.preventDefault()
        if (!editingReview) return
        setBusy(true)
        setError('')
        try {
            await updateReview(editingReview.review_id, {
                content: editContent,
                rating: editRating,
            })
            if (editFiles.length) await uploadReviewImages(editingReview.review_id, editFiles)
            setEditingReview(null)
            setEditFiles([])
            setRemovedImageIds([])
            setNotice(removedImageIds.length ? 'Đã cập nhật nội dung và ảnh mới. Ảnh cũ được đánh dấu bỏ trong cửa sổ chỉnh sửa; cần API backend xóa ảnh để xóa vĩnh viễn.' : 'Đã cập nhật đánh giá.')
            await loadReviews()
        } catch (err) {
            setError(err.response?.data?.detail || err.message || 'Không thể sửa đánh giá.')
        } finally {
            setBusy(false)
        }
    }

    async function removeReview(id) {
        if (!window.confirm('Ẩn đánh giá này?')) return

        try {
            await deleteReview(id)
            if (editingReview?.review_id === id) setEditingReview(null)
            await loadReviews()

            if (isAuthenticated) {
                await loadDeliveredOrders()
            }
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                err.message ||
                'Không thể ẩn đánh giá.'
            )
        }
    }

    return (
        <section className="review-section">
            <div className="section-heading">
                <div>
                    <p className="section-eyebrow">CUSTOMER VOICES</p>
                    <h2>Đánh giá sản phẩm</h2>
                </div>

                <strong>
                    {Number(data.average_rating || 0).toFixed(1)} / 5 · {data.total || 0} đánh giá
                </strong>
            </div>

            {isAuthenticated && (
                <form className="review-form" onSubmit={submit}>
                    <h3>Viết đánh giá</h3>

                    {eligibilityLoading ? (
                        <p>Đang kiểm tra đơn hàng đã giao...</p>
                    ) : eligibleOrderItems.length > 0 ? (
                        <>
                            <label>
                                Chọn sản phẩm trong đơn hàng đã giao
                                <select
                                    value={orderItemId}
                                    onChange={event =>
                                        setOrderItemId(event.target.value)
                                    }
                                    required
                                >
                                    <option value="">
                                        Chọn đơn hàng / sản phẩm
                                    </option>

                                    {eligibleOrderItems.map(item => (
                                        <option
                                            key={item.order_item_id}
                                            value={item.order_item_id}
                                        >
                                            Đơn #{item.order_id} · {item.product_name}
                                            {item.variant_info
                                                ? ` · ${item.variant_info}`
                                                : ''}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                Số sao
                                <select
                                    value={rating}
                                    onChange={event =>
                                        setRating(Number(event.target.value))
                                    }
                                >
                                    {[5, 4, 3, 2, 1].map(number => (
                                        <option key={number} value={number}>
                                            {number} sao
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                Nhận xét
                                <textarea
                                    value={content}
                                    onChange={event =>
                                        setContent(event.target.value)
                                    }
                                    maxLength="2000"
                                />
                            </label>

                            <label>
                                Ảnh (tối đa 5)
                                <input
                                    type="file"
                                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                                    multiple
                                    onChange={event => {
                                        const selectedFiles = Array.from(event.target.files || [])

                                        if (selectedFiles.some(file => !['image/jpeg', 'image/png'].includes(file.type))) {
                                            setError('Chỉ chấp nhận ảnh JPG, JPEG hoặc PNG.')
                                            event.target.value = ''
                                            setFiles([])
                                            return
                                        }

                                        setError('')
                                         setFiles(selectedFiles.slice(0, 5))
                                    }}
                                />
                            </label>

                            <button
                                className="primary-button"
                                disabled={busy}
                            >
                                {busy ? 'Đang gửi...' : 'Gửi đánh giá'}
                            </button>
                        </>
                    ) : purchasedOrderItems.length > 0 ? (
                        <div className="review-already-submitted">
                            <div className="review-already-product">
                                {productImage ? (
                                    <img src={productImage} alt={productName || 'Ảnh sản phẩm'} />
                                ) : (
                                    <div className="review-already-image-fallback"><i className="fa-solid fa-bag-shopping" /></div>
                                )}
                                <div className="review-already-product-copy">
                                    <strong>{productName || 'Sản phẩm đã mua'}</strong>
                                    <span>Bài đánh giá của bạn</span>
                                </div>
                                <span className="review-already-check"><i className="fa-solid fa-check" /> Đã đánh giá</span>
                            </div>
                            <div className="review-already-body">
                                <div>
                                    <span className="review-already-kicker">CẢM NHẬN CỦA BẠN</span>
                                    <strong> Cảm ơn bạn đã chia sẻ trải nghiệm!</strong>
                                    <p>Bạn đã gửi đánh giá cho sản phẩm này. Có thể xem lại, chỉnh sửa hoặc ẩn đánh giá ở danh sách bên dưới.</p>
                                </div>
                                <div className="review-already-decoration"><i className="fa-solid fa-star" /><span>FOURY</span></div>
                            </div>
                        </div>
                    ) : (
                        <div className="review-not-eligible">
                            <i className="fa-solid fa-bag-shopping" />
                            <strong>Chưa thể đánh giá sản phẩm</strong>
                            <p>Bạn cần mua và nhận sản phẩm này thành công trước khi có thể gửi đánh giá.</p>
                        </div>
                    )}
                </form>
            )}

            {error && <p className="form-error">{error}</p>}
            {notice && <p className="form-success">{notice}</p>}

            <div className="review-list">
                {(data.items || []).map(item => {
                    const reviewImages = (item.images || [])
                        .map(image => resolveMediaUrl(image.image_url))
                        .filter(Boolean)

                    return (
                        <article
                            className="review-card"
                            key={item.review_id}
                        >
                            <strong>{item.user_name}</strong>

                            <span>
                                {'★'.repeat(item.rating)}
                                {'☆'.repeat(5 - item.rating)}
                            </span>

                            <p>{item.content}</p>

                            <div className="review-images">
                                {reviewImages.map((imageUrl, index) => (
                                    <button
                                        type="button"
                                        key={item.images[index].image_id}
                                        onClick={() =>
                                            openViewer(reviewImages, index)
                                        }
                                        aria-label={`Xem ảnh đánh giá ${index + 1}`}
                                    >
                                        <img
                                            src={imageUrl}
                                            alt={`Ảnh đánh giá ${index + 1}`}
                                            loading="lazy"
                                        />
                                    </button>
                                ))}
                            </div>

                            {Number(user?.user_id) === Number(item.user_id) && (
                                <div className="button-row">
                                    <button
                                        className="text-link"
                                        onClick={() => editReview(item)}
                                    >
                                        Sửa đánh giá
                                    </button>

                                    <button
                                        className="text-link danger-link"
                                        onClick={() =>
                                            removeReview(item.review_id)
                                        }
                                    >
                                        Ẩn đánh giá
                                    </button>
                                </div>
                            )}
                        </article>
                    )
                })}

                {!data.items?.length && (
                    <p className="empty-inline">
                        Chưa có đánh giá cho sản phẩm này.
                    </p>
                )}
            </div>

            {editingReview && (
                <div className="review-edit-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setEditingReview(null) }}>
                    <form className="review-edit-modal" onSubmit={saveEditedReview}>
                        <button className="review-edit-close" type="button" onClick={() => { setEditingReview(null); setRemovedImageIds([]); setEditFiles([]) }} disabled={busy} aria-label="Đóng">×</button>
                        <p className="review-edit-eyebrow">FOURY · CUSTOMER VOICES</p>
                        <h3>Chỉnh sửa đánh giá</h3>
                        <div className="review-edit-product">
                            {productImage ? <img className="review-edit-product-image" src={productImage} alt={productName || 'Ảnh sản phẩm'} /> : <div className="review-edit-product-icon"><i className="fa-solid fa-bag-shopping" /></div>}
                            <div><strong>{productName || 'Đánh giá sản phẩm đã mua'}</strong><span>Bài đánh giá của bạn</span></div>
                        </div>
                        <label className="review-edit-label">Đánh giá của bạn</label>
                        <div className="review-edit-rating">
                            {[1, 2, 3, 4, 5].map(value => (
                                <button key={value} type="button" className={value <= editRating ? 'active' : ''} onClick={() => setEditRating(value)} aria-label={`${value} sao`}>★</button>
                            ))}
                            <span>{['', 'Rất không hài lòng', 'Không hài lòng', 'Bình thường', 'Hài lòng', 'Rất hài lòng'][editRating]}</span>
                        </div>
                        <label className="review-edit-label" htmlFor="review-edit-content">Nhận xét</label>
                        <textarea id="review-edit-content" value={editContent} onChange={event => setEditContent(event.target.value)} maxLength={2000} placeholder="Chia sẻ cảm nhận của bạn về sản phẩm..." />
                        <div className="review-edit-image-heading"><label className="review-edit-label">Hình ảnh đánh giá</label><small>Tối đa 5 ảnh, mỗi ảnh ≤ 5MB</small></div>
                        <div className="review-edit-images">
                            {(editingReview.images || []).map((image, index) => {
                                const url = resolveMediaUrl(image.image_url)
                                if (!url || removedImageIds.includes(image.image_id)) return null
                                return (
                                    <div className="review-edit-existing-image" key={image.image_id || index}>
                                        <img src={url} alt={`Ảnh đã đăng ${index + 1}`} />
                                        <button
                                            type="button"
                                            onClick={() => setRemovedImageIds(current => [...current, image.image_id])}
                                            disabled={busy}
                                            aria-label="Bỏ ảnh đã đăng"
                                            title="Bỏ ảnh này khỏi bản chỉnh sửa"
                                        >×</button>
                                    </div>
                                )
                            })}
                            {editFiles.map((file, index) => <div className="review-edit-new-image" key={`${file.name}-${index}`}><img src={URL.createObjectURL(file)} alt={file.name} /><button type="button" onClick={() => setEditFiles(current => current.filter((_, i) => i !== index))} aria-label="Bỏ ảnh mới">×</button></div>)}
                            {(editingReview.images || []).filter(image => !removedImageIds.includes(image.image_id)).length + editFiles.length < 5 && <label className="review-edit-upload"><span>＋</span>Thêm ảnh<input type="file" accept="image/*" multiple onChange={handleEditFiles} disabled={busy} /></label>}
                        </div>
                        <div className="review-edit-footer">
                            <button type="button" className="review-edit-delete" onClick={() => removeReview(editingReview.review_id)} disabled={busy}>Ẩn đánh giá</button>
                            <div><button type="button" className="review-edit-cancel" onClick={() => { setEditingReview(null); setRemovedImageIds([]); setEditFiles([]) }} disabled={busy}>Hủy</button><button type="submit" className="review-edit-save" disabled={busy}>{busy ? 'Đang lưu...' : 'Lưu thay đổi'}</button></div>
                        </div>
                    </form>
                </div>
            )}

            {viewer && (
                <ReviewImageViewer
                    images={viewer.images}
                    activeIndex={viewer.activeIndex}
                    onClose={closeViewer}
                    onChange={changeViewerImage}
                />
            )}
        </section>
    )
}
