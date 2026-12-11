
import { useEffect, useState } from 'react'
import { formatPrice } from '../../components/shop/ProductCard.jsx'
import {
    getOrderDetail,
    getOrderStatusHistory,
    cancelOrder,
} from '../../services/orderService.js'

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
    return new Date(value).toLocaleString('vi-VN')
}

export default function OrderDetail({ orderId, onBack }) {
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
        const data = response?.order || response

        setOrder(data)

        try {
            const historyResponse = await getOrderStatusHistory(orderId)

            const historyData = Array.isArray(historyResponse)
                ? historyResponse
                : historyResponse?.items || []

            setHistory(
                historyData.length > 0
                    ? historyData
                    : data.status_history || []
            )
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
                const data = response?.order || response

                let historyData = data.status_history || []

                try {
                    const historyResponse = await getOrderStatusHistory(orderId)

                    historyData = Array.isArray(historyResponse)
                        ? historyResponse
                        : historyResponse?.items || historyData
                } catch {
                    historyData = data.status_history || []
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
            <main className="page-container order-page">
                <button className="back-link" onClick={onBack}>
                    ← Quay lại đơn hàng
                </button>

                <div className="empty-state">
                    <p>Đang tải chi tiết đơn hàng...</p>
                </div>
            </main>
        )
    }

    if (error || !order) {
        return (
            <main className="page-container order-page">
                <button className="back-link" onClick={onBack}>
                    ← Quay lại đơn hàng
                </button>

                <div className="form-error">
                    {error || 'Không tìm thấy đơn hàng.'}
                </div>
            </main>
        )
    }

    const currentIndex = steps.findIndex(
        step => step.key === order.status
    )

    return (
        <main className="page-container order-page">
            <button className="back-link" onClick={onBack}>
                ← Quay lại đơn hàng
            </button>

            <header className="store-title">
                <p className="section-eyebrow">MY SOLEÁ</p>
                <h1>Chi tiết đơn hàng #{order.order_id}</h1>
                <p>Đặt lúc {dateFormat(order.created_at)}</p>
            </header>

            <section className="order-status">
                <h2>Trạng thái đơn hàng</h2>

                <span className={`status-pill status-${order.status}`}>
                    {labels[order.status] || order.status}
                </span>

                {order.status === 'cancelled' ? (
                    <p>Đơn hàng đã bị hủy.</p>
                ) : order.status === 'returned' ? (
                    <p>Đơn hàng đã hoàn trả.</p>
                ) : (
                    <div className="order-progress">
                        {steps.map((step, index) => {
                            const done = currentIndex >= index

                            return (
                                <div
                                    key={step.key}
                                    className={done ? 'done' : ''}
                                >
                                    <span>{done ? '✓' : index + 1}</span>
                                    <small>{step.label}</small>
                                </div>
                            )
                        })}
                    </div>
                )}
            </section>

            <section className="order-card">
                <h2>Thông tin nhận hàng</h2>

                <p>
                    <strong>{order.shipping_name}</strong>
                </p>
                <p>{order.shipping_phone}</p>
                <p>{order.shipping_address}</p>

                {order.note && <p>Ghi chú: {order.note}</p>}

                <h2>Thông tin thanh toán</h2>

                <p>Phương thức: {order.payment_method || 'COD'}</p>

                <p>
                    Trạng thái thanh toán:{' '}
                    {order.payment_status || 'unpaid'}
                </p>

                <h2>Sản phẩm</h2>

                {(order.items || []).length === 0 ? (
                    <p>Không có thông tin sản phẩm.</p>
                ) : (
                    <div className="order-card-products">
                        {order.items.map((item, index) => (
                            <div key={item.order_item_id || index}>
                                {item.image || item.product_image ? (
                                    <img
                                        src={item.image || item.product_image}
                                        alt={
                                            item.product_name ||
                                            item.name ||
                                            'Sản phẩm'
                                        }
                                    />
                                ) : (
                                    <span className="mini-product-placeholder">
                                        S
                                    </span>
                                )}

                                <span>
                                    {item.product_name || item.name || 'Sản phẩm'}
                                    {' × '}
                                    {item.quantity}
                                </span>

                                <strong>
                                    {formatPrice(
                                        Number(item.unit_price || 0) *
                                        Number(item.quantity || 0)
                                    )}
                                </strong>
                            </div>
                        ))}
                    </div>
                )}

                <h2>Chi phí đơn hàng</h2>

                <p>
                    Phí vận chuyển:{' '}
                    {formatPrice(order.shipping_fee || 0)}
                </p>

                <p>
                    <strong>
                        Tổng thanh toán: {formatPrice(order.total_amount)}
                    </strong>
                </p>

                <h2>Lịch sử trạng thái</h2>

                {history.length === 0 ? (
                    <p>Chưa có lịch sử trạng thái.</p>
                ) : (
                    <div className="order-history">
                        {history.map((entry, index) => {
                            const status = entry.new_status || entry.status

                            return (
                                <div key={entry.history_id || index}>
                                    <strong>
                                        {labels[status] || status}
                                    </strong>

                                    <span>
                                        {dateFormat(entry.created_at)}
                                    </span>

                                    {entry.note && <p>{entry.note}</p>}
                                </div>
                            )
                        })}
                    </div>
                )}

                {order.status === 'pending' && (
                    <div className="order-cancel">
                        <h2>Hủy đơn hàng</h2>

                        <label>
                            Lý do hủy đơn
                            <textarea
                                value={cancelReason}
                                onChange={e => setCancelReason(e.target.value)}
                                placeholder="Nhập lý do bạn muốn hủy đơn..."
                                rows={3}
                                disabled={cancelLoading}
                            />
                        </label>

                        {cancelError && (
                            <p className="form-error">
                                {cancelError}
                            </p>
                        )}

                        <button
                            className="secondary-button"
                            onClick={handleCancelOrder}
                            disabled={cancelLoading}
                        >
                            {cancelLoading
                                ? 'Đang xử lý...'
                                : 'Hủy đơn hàng'}
                        </button>
                    </div>
                )}

                {cancelSuccess && (
                    <p className="success-message">
                        {cancelSuccess}
                    </p>
                )}
            </section>
        </main>
    )
}
