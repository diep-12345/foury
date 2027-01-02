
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

export default function ReviewList({ productId, initialOrderItemId = null }) {
    const { isAuthenticated, user } = useAuth()

    const [data, setData] = useState({
        items: [],
        total: 0,
        average_rating: 0,
    })

    const [deliveredOrders, setDeliveredOrders] = useState([])
    const [rating, setRating] = useState(5)
    const [content, setContent] = useState('')
    const [files, setFiles] = useState([])
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [busy, setBusy] = useState(false)
    const [eligibilityLoading, setEligibilityLoading] = useState(false)

    const [viewer, setViewer] = useState(null)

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

    const selectedOrderItem = eligibleOrderItems.find(
        item => Number(item.order_item_id) === Number(initialOrderItemId)
    ) || eligibleOrderItems[0]

    const effectiveOrderItemId = selectedOrderItem?.order_item_id || ''

    const ratingLabels = {
        1: 'Rất không hài lòng',
        2: 'Không hài lòng',
        3: 'Bình thường',
        4: 'Hài lòng',
        5: 'Rất hài lòng',
    }

    async function submit(event) {
        event.preventDefault()

        if (!effectiveOrderItemId) {
            setError('Vui lòng chọn sản phẩm trong đơn hàng đã giao.')
            return
        }

        setBusy(true)
        setError('')
        setNotice('')

        try {
            const review = await createReview(productId, {
                order_item_id: Number(effectiveOrderItemId),
                rating,
                content,
                image_urls: [],
            })

            if (files.length) {
                await uploadReviewImages(review.review_id, files)
            }

            setContent('')
            setFiles([])
            setRating(5)
            setNotice('Đã gửi đánh giá.')
            window.dispatchEvent(new Event('foury:review-updated'))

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

    async function editReview(item) {
        const nextContent = window.prompt(
            'Chỉnh sửa nhận xét',
            item.content || ''
        )

        if (nextContent === null) return

        const nextRating = window.prompt(
            'Số sao (1–5)',
            String(item.rating)
        )

        if (nextRating === null) return

        const parsedRating = Number(nextRating)

        if (
            !Number.isInteger(parsedRating) ||
            parsedRating < 1 ||
            parsedRating > 5
        ) {
            setError('Số sao phải nằm trong khoảng từ 1 đến 5.')
            return
        }

        try {
            await updateReview(item.review_id, {
                content: nextContent,
                rating: parsedRating,
            })

            await loadReviews()
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                err.message ||
                'Không thể sửa đánh giá.'
            )
        }
    }

    async function removeReview(id) {
        if (!window.confirm('Ẩn đánh giá này?')) return

        try {
            await deleteReview(id)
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
                            {selectedOrderItem && (
                                <div className="review-selected-product">
                                    {selectedOrderItem.image || selectedOrderItem.product_image || selectedOrderItem.image_url ? (
                                        <img src={resolveMediaUrl(selectedOrderItem.image || selectedOrderItem.product_image || selectedOrderItem.image_url)} alt={selectedOrderItem.product_name || 'Sản phẩm'} />
                                    ) : <span className="review-selected-product-placeholder">F</span>}
                                    <div>
                                        <strong>{selectedOrderItem.product_name || 'Sản phẩm'}</strong>
                                        <p>
                                            {selectedOrderItem.variant_info || 'Phân loại mặc định'}
                                            {selectedOrderItem.quantity ? ` | Số lượng: ${selectedOrderItem.quantity}` : ''}
                                        </p>
                                    </div>
                                </div>
                            )}

                            <div className="review-star-field">
                                <span className="review-field-label">Số sao <b>*</b></span>
                                <div className="review-star-picker" role="radiogroup" aria-label="Chọn số sao">
                                    {[1, 2, 3, 4, 5].map(number => (
                                        <button
                                            key={number}
                                            type="button"
                                            role="radio"
                                            aria-checked={rating === number}
                                            aria-label={`${number} sao`}
                                            className={number <= rating ? 'active' : ''}
                                            onClick={() => setRating(number)}
                                        >★</button>
                                    ))}
                                    <span className="review-rating-caption">{ratingLabels[rating]}</span>
                                </div>
                            </div>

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
                    ) : (
                        <p className="empty-inline">
                            {purchasedOrderItems.length > 0
                                ? 'Bạn đã đánh giá sản phẩm này trong tất cả đơn hàng đã giao.'
                                : 'Bạn cần mua và nhận sản phẩm này thành công trước khi có thể đánh giá.'}
                        </p>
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
