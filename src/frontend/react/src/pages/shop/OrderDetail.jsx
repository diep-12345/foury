import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Home, UserRound, Phone, MapPin, FileText,
    CreditCard, Package, Receipt, Clock3, X, RotateCcw, Star, ShoppingBag,} from 'lucide-react'
import { formatPrice } from '../../components/shop/ProductCard.jsx'
import {
    getOrderDetail,
    getOrderStatusHistory,
    cancelOrder,
} from '../../services/orderService.js'
import '../../styles/OrderDetail.css'

const labels = {
    pending: 'Chờ xác nhận',
    confirmed: 'Đã xác nhận',
    shipping: 'Đang giao',
    delivered: 'Đã giao',
    cancelled: 'Đã hủy',
    returned: 'Đã hoàn hàng',
}

const steps = [
    { key: 'pending', label: 'Chờ xác nhận' },
    { key: 'confirmed', label: 'Đã xác nhận' },
    { key: 'shipping', label: 'Đang giao' },
    { key: 'delivered', label: 'Đã giao' },
]

const dateFormat = (value) => {
    if (!value) return '—'

    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return '—'

    return date.toLocaleString('vi-VN')
}

const paymentStatusLabels = {
    unpaid: 'Chưa thanh toán',
    paid: 'Đã thanh toán',
    partially_refunded: 'Đã hoàn một phần',
    refunded: 'Đã hoàn tiền',
}

export default function OrderDetail({ orderId, onBack, onOpenProduct, onRequestReturn, onBuyAgain }) {
    const [order, setOrder] = useState(null)
    const [history, setHistory] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [cancelReason, setCancelReason] = useState('')
    const [cancelLoading, setCancelLoading] = useState(false)
    const [cancelError, setCancelError] = useState('')
    const [cancelSuccess, setCancelSuccess] = useState('')

    async function loadOrder() {
        const response = await getOrderDetail(orderId)
        const data = response?.order || response?.data?.order || response?.data || response

        setOrder(data)

        try {
            const historyResponse = await getOrderStatusHistory(orderId)
            const historyData = Array.isArray(historyResponse)
                ? historyResponse
                : historyResponse?.items || historyResponse?.data?.items || []

            const normalizedHistory = historyData.length > 0
                ? historyData
                : data.status_history || []
            const latestStatus = normalizedHistory[normalizedHistory.length - 1]?.new_status
                || normalizedHistory[normalizedHistory.length - 1]?.status
            if (data.status && latestStatus !== data.status) {
                normalizedHistory.push({
                    history_id: `current-${data.status}`,
                    new_status: data.status,
                    created_at: data.updated_at || data.created_at,
                    note: 'Trạng thái đơn hàng hiện tại',
                })
            }
            setHistory(normalizedHistory)
        } catch {
            setHistory(data.status_history || [])
        }
    }

    useEffect(() => {
        let active = true

        async function load() {
            try {
                setLoading(true)
                setError('')

                const response = await getOrderDetail(orderId)
                const data = response?.order || response?.data?.order || response?.data || response

                let historyData = data.status_history || []

                try {
                    const historyResponse = await getOrderStatusHistory(orderId)
                    historyData = Array.isArray(historyResponse)
                        ? historyResponse
                        : historyResponse?.items || historyResponse?.data?.items || historyData
                } catch {
                    historyData = data.status_history || []
                }

                const latestStatus = historyData[historyData.length - 1]?.new_status
                    || historyData[historyData.length - 1]?.status
                if (data.status && latestStatus !== data.status) {
                    historyData = [...historyData, {
                        history_id: `current-${data.status}`,
                        new_status: data.status,
                        created_at: data.updated_at || data.created_at,
                        note: 'Trạng thái đơn hàng hiện tại',
                    }]
                }

                if (active) {
                    setOrder(data)
                    setHistory(historyData)
                }
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.detail ||
                        err.message ||
                        'Không thể tải chi tiết đơn hàng.'
                    )
                }
            } finally {
                if (active) setLoading(false)
            }
        }

        if (orderId) {
            load()
        } else {
            setLoading(false)
            setError('Không tìm thấy mã đơn hàng.')
        }

        return () => {
            active = false
        }
    }, [orderId])

    async function handleCancelOrder() {
        if (!cancelReason.trim()) {
            setCancelError('Vui lòng nhập lý do hủy đơn.')
            return
        }

        const confirmed = window.confirm(
            'Bạn có chắc chắn muốn hủy đơn hàng này?'
        )

        if (!confirmed) return

        try {
            setCancelLoading(true)
            setCancelError('')
            setCancelSuccess('')

            await cancelOrder(orderId, cancelReason.trim())
            await loadOrder()

            setCancelReason('')
            setCancelSuccess('Hủy đơn hàng thành công.')
        } catch (err) {
            setCancelError(
                err.response?.data?.detail ||
                err.message ||
                'Không thể hủy đơn hàng.'
            )
        } finally {
            setCancelLoading(false)
        }
    }

    if (loading) {
        return (
            <main className="page-container order-detail-page">
                <button className="od-back-link" onClick={onBack} type="button">
                    <ArrowLeft size={19} strokeWidth={1.8} />
                        Quay lại đơn hàng
                </button>
                <div className="od-message" role="status">Đang tải chi tiết đơn hàng...</div>
            </main>
        )
    }

    if (error || !order) {
        return (
            <main className="page-container order-detail-page">
                <button className="od-back-link" onClick={onBack} type="button">
                    <span aria-hidden="true">←</span>
                    Quay lại đơn hàng
                </button>
                <div className="od-error" role="alert">
                    {error || 'Không tìm thấy đơn hàng.'}
                </div>
            </main>
        )
    }

    const items = Array.isArray(order.items) ? order.items : []
    const currentIndex = steps.findIndex(step => step.key === order.status)
    const subtotal = items.reduce(
        (sum, item) => sum + Number(item.unit_price || 0) * Number(item.quantity || 0),
        0
    )
    const discount = Number(order.discount_amount || 0)

    return (
        <main className="page-container order-detail-page">
            <button className="od-back-link" onClick={onBack} type="button">
                <span aria-hidden="true">←</span>
                Quay lại đơn hàng
            </button>

            <header className="od-hero">
                <p className="od-eyebrow">MY FOURY</p>
                <h1>Chi tiết đơn hàng <span>#{order.order_id}</span></h1>
                <p>Đặt lúc {dateFormat(order.created_at)}</p>
                <span className="od-hero-shape od-hero-shape-left" aria-hidden="true" />
                <span className="od-hero-shape od-hero-shape-right" aria-hidden="true" />
            </header>

            <section className="od-status-card">
                <div className="od-status-heading">
                    <h2>Trạng thái đơn hàng</h2>
                    <span className={`od-status-pill status-${order.status}`}>
                        {labels[order.status] || order.status}
                    </span>
                </div>

                {order.status === 'cancelled' ? (
                    <p className="od-status-note">Đơn hàng đã bị hủy.</p>
                ) : order.status === 'returned' ? (
                    <p className="od-status-note">Đơn hàng đã hoàn trả.</p>
                ) : (
                    <div className="od-progress">
                        {steps.map((step, index) => {
                            const done = currentIndex >= index
                            return (
                                <div
                                    key={step.key}
                                    className={`od-progress-step ${done ? 'is-done' : ''} ${currentIndex === index ? 'is-current' : ''}`}
                                >
                                    <span className="od-progress-circle">
                                        {done ? <Check size={17} strokeWidth={2.2} /> : index + 1}
                                    </span>
                                    <small>{step.label}</small>
                                </div>
                            )
                        })}
                    </div>
                )}
            </section>

            <div className="od-layout">
                <div className="od-main-column">
                    <section className="od-panel">
                        <h2><span className="od-section-icon"> <Home size={17} /></span>Thông tin nhận hàng</h2>
                        <div className="od-info-list">
                            <p><span aria-hidden="true"> <UserRound size={17} /></span><strong>{order.shipping_name || '—'}</strong></p>
                            <p><span aria-hidden="true"> <Phone size={17} /></span>{order.shipping_phone || '—'}</p>
                            <p><span aria-hidden="true"><MapPin size={17} /></span>{order.shipping_address || '—'}</p>
                            {order.note && <p><span aria-hidden="true"><FileText size={17} /></span>Ghi chú: {order.note}</p>}
                        </div>
                    </section>

                    <section className="od-panel">
                        <h2><span className="od-section-icon"> <CreditCard size={17} /></span>Thông tin thanh toán</h2>
                        <div className="od-payment-lines">
                            <p>Phương thức thanh toán: <strong className="od-tag od-tag-pink">{order.payment_method || 'COD'}</strong></p>
                            <p>Trạng thái thanh toán: <strong className={`od-tag ${order.payment_status === 'paid' ? 'od-tag-green' : 'od-tag-amber'}`}>
                                {paymentStatusLabels[order.payment_status] || order.payment_status || 'Chưa thanh toán'}
                            </strong></p>
                        </div>
                    </section>

                    <section className="od-panel od-products-panel">
                        <h2><span className="od-section-icon"> <Package size={17} /></span>Sản phẩm ({items.length})</h2>

                        {items.length === 0 ? (
                            <p className="od-muted">Không có thông tin sản phẩm.</p>
                        ) : (
                            <div className="od-products-list">
                                {items.map((item, index) => {
                                    const image = item.image || item.product_image || item.image_url
                                    const name = item.product_name || item.name || 'Sản phẩm'
                                    const lineTotal = Number(item.unit_price || 0) * Number(item.quantity || 0)

                                    return (
                                        <article className="od-product-row" key={item.order_item_id || index}>
                                            <div className="od-product-image">
                                                {image ? (
                                                    <img src={image} alt={name} />
                                                ) : (
                                                    <span>F</span>
                                                )}
                                            </div>
                                            <div className="od-product-info">
                                                <h3>{name}</h3>
                                                {item.variant_info && <p>{item.variant_info}</p>}
                                                <small>Đơn giá: {formatPrice(item.unit_price)}</small>
                                            </div>
                                            <span className="od-product-quantity">× {item.quantity}</span>
                                            <strong className="od-product-price">{formatPrice(lineTotal)}</strong>
                                            {order.status === 'delivered' && (item.product_id || item.product?.product_id) && (
                                                <button className="od-item-review-button" type="button" onClick={() => onOpenProduct?.(item.product_id || item.product?.product_id, item.order_item_id)}>
                                                    <Star size={15} /> Đánh giá sản phẩm
                                                </button>
                                            )}
                                        </article>
                                    )
                                })}
                            </div>
                        )}
                    </section>
                </div>

                <aside className="od-side-column">
                    <section className="od-panel od-cost-panel">
                        <h2><span className="od-section-icon"><Receipt size={17} /></span>Chi phí đơn hàng</h2>
                        <div className="od-cost-line">
                            <span>Tạm tính ({items.length} sản phẩm)</span>
                            <strong>{formatPrice(subtotal)}</strong>
                        </div>
                        {discount > 0 && (
                            <div className="od-cost-line od-discount-line">
                                <span>Giảm giá</span>
                                <strong>−{formatPrice(discount)}</strong>
                            </div>
                        )}
                        <div className="od-cost-total">
                            <span>Tổng thanh toán</span>
                            <strong>{formatPrice(order.total_amount)}</strong>
                        </div>
                    </section>

                    <section className="od-panel od-history-panel">
                        <h2><span className="od-section-icon"> <Clock3 size={17} /></span>Lịch sử trạng thái</h2>
                        {history.length === 0 ? (
                            <p className="od-muted">Chưa có lịch sử trạng thái.</p>
                        ) : (
                            <div className="od-history-list">
                                {history.map((entry, index) => {
                                    const status = entry.new_status || entry.status
                                    const isLatest = index === history.length - 1
                                    return (
                                        <div className={`od-history-entry ${isLatest ? 'is-latest' : 'is-complete'}`} key={entry.history_id || index}>
                                            <span className="od-history-dot" />
                                            <div>
                                                <strong>{labels[status] || status || 'Chưa cập nhật'}</strong>
                                                <time>{dateFormat(entry.created_at)}</time>
                                                {entry.note && <p>{entry.note}</p>}
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </section>

                    {order.status === 'delivered' && (
                        <section className="od-panel od-order-actions-panel">
                            <h2><span className="od-section-icon"><ShoppingBag size={17} /></span>Hỗ trợ đơn hàng</h2>
                            <p>Bạn có thể gửi yêu cầu trả hàng hoặc hoàn tiền nếu đơn hàng đáp ứng điều kiện.</p>
                            <div className="od-order-action-buttons">
                                <button className="od-buy-again-button" type="button" onClick={() => onBuyAgain?.(items)}>
                                    <ShoppingBag size={17} /> Mua lại
                                </button>
                                <button className="od-return-button" type="button" onClick={() => onRequestReturn?.(order.order_id)}>
                                    <RotateCcw size={17} /> Trả hàng / Hoàn tiền
                                </button>
                            </div>
                        </section>
                    )}

                    {order.status === 'pending' && (
                        <section className="od-panel od-cancel-panel">
                            <h2><span className="od-section-icon"><X size={17} /></span>Hủy đơn hàng</h2>
                            <label htmlFor="od-cancel-reason">Lý do hủy đơn</label>
                            <textarea
                                id="od-cancel-reason"
                                value={cancelReason}
                                onChange={e => setCancelReason(e.target.value)}
                                placeholder="Nhập lý do bạn muốn hủy đơn..."
                                rows={4}
                                disabled={cancelLoading}
                            />

                            {cancelError && <p className="od-form-error" role="alert">{cancelError}</p>}

                            <button
                                className="od-cancel-button"
                                onClick={handleCancelOrder}
                                disabled={cancelLoading}
                                type="button"
                            >
                                {cancelLoading ? 'Đang xử lý...' : 'Hủy đơn hàng'}
                            </button>
                        </section>
                    )}

                    {cancelSuccess && <p className="od-success-message">{cancelSuccess}</p>}
                </aside>
            </div>
        </main>
    )
}
