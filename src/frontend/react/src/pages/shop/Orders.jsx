
import { useEffect, useState } from 'react'
import { formatPrice } from '../../components/shop/ProductCard.jsx'
import { getMyOrders } from '../../services/orderService.js'

const labels = {
    pending: 'Chờ xác nhận',
    confirmed: 'Đã xác nhận',
    shipping: 'Đang giao',
    delivered: 'Đã giao',
    cancelled: 'Đã hủy',
    returned: 'Đã hoàn hàng',
}

const dateFormat = (value) => {
    if (!value) return '—'
    return new Date(value).toLocaleString('vi-VN')
}

export default function Orders({ onBack, onOpenOrder }) {
    const [orders, setOrders] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [filter, setFilter] = useState('all')

    useEffect(() => {
        let active = true

        async function loadOrders() {
            try {
                setLoading(true)
                setError('')

                const response = await getMyOrders()
                const data = Array.isArray(response)
                    ? response
                    : response?.items || response?.orders || []

                if (active) setOrders(data)
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.detail ||
                        err.message ||
                        'Không thể tải danh sách đơn hàng.'
                    )
                }
            } finally {
                if (active) setLoading(false)
            }
        }

        loadOrders()

        return () => {
            active = false
        }
    }, [])

    const visibleOrders = filter === 'all'
        ? orders
        : orders.filter((order) => order.status === filter)

    return (
        <main className="page-container order-page">
            <button className="back-link" onClick={onBack}>
                ← Quay lại tài khoản
            </button>

            <header className="store-title">
                <p className="section-eyebrow">MY SOLEÁ</p>
                <h1>Đơn hàng của tôi</h1>
                <p>Theo dõi các đơn hàng bạn đã đặt.</p>
            </header>

            <div className="order-filters">
                {[
                    ['all', 'Tất cả'],
                    ['pending', 'Chờ xác nhận'],
                    ['confirmed', 'Đã xác nhận'],
                    ['shipping', 'Đang giao'],
                    ['delivered', 'Đã giao'],
                    ['cancelled', 'Đã hủy'],
                ].map(([value, label]) => (
                    <button
                        key={value}
                        className={filter === value ? 'active' : ''}
                        onClick={() => setFilter(value)}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {loading && (
                <div className="empty-state">
                    <p>Đang tải đơn hàng...</p>
                </div>
            )}

            {!loading && error && (
                <div className="form-error">
                    Không thể tải đơn hàng: {error}
                </div>
            )}

            {!loading && !error && visibleOrders.length === 0 && (
                <div className="empty-state">
                    <h2>
                        {orders.length === 0
                            ? 'Chưa có đơn hàng'
                            : 'Không có đơn hàng ở trạng thái này'}
                    </h2>
                    <p>Các đơn hàng bạn đã đặt sẽ xuất hiện tại đây.</p>
                </div>
            )}

            {!loading && !error && visibleOrders.length > 0 && (
                <div className="orders-list">
                    {visibleOrders.map((order) => (
                        <article className="order-card" key={order.order_id}>
                            <div className="order-card-top">
                                <div>
                                    <span className="muted-label">MÃ ĐƠN HÀNG</span>
                                    <strong>#{order.order_id}</strong>
                                </div>

                                <span className={`status-pill status-${order.status}`}>
                                    {labels[order.status] || order.status}
                                </span>
                            </div>

                            <div className="order-card-meta">
                                <span>{dateFormat(order.created_at)}</span>
                                <span>{order.items?.length || 0} sản phẩm</span>
                                <span>{order.payment_method || 'COD'}</span>
                            </div>

                            <div className="order-card-products">
                                {(order.items || []).slice(0, 3).map((item, index) => (
                                    <div key={item.order_item_id || index}>
                                        {item.image || item.product_image ? (
                                            <img
                                                src={item.image || item.product_image}
                                                alt={item.product_name || item.name || 'Sản phẩm'}
                                            />
                                        ) : (
                                            <span className="mini-product-placeholder">S</span>
                                        )}

                                        <span>
                                            {item.product_name || item.name || 'Sản phẩm'}
                                            {' × '}
                                            {item.quantity}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            <div className="order-card-bottom">
                                <strong>{formatPrice(order.total_amount)}</strong>

                                <button
                                    className="secondary-button"
                                    onClick={() => onOpenOrder?.(order.order_id)}
                                >
                                    Xem chi tiết
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </main>
    )
}
