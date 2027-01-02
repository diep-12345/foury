import { useEffect, useState } from 'react'
import {
    ArrowLeft, CalendarDays, Check,
    ChevronRight, Clock3, CreditCard,
    Heart, PackageCheck, RotateCcw, Truck,
    UsersRound, X, LayoutGrid, Star, ShoppingBag,} from 'lucide-react'

import { formatPrice } from '../../components/shop/ProductCard.jsx'
import { getMyOrders } from '../../services/orderService.js'
import '../../styles/Orders.css'

const labels = {
    pending: 'Chờ xác nhận',
    confirmed: 'Đã xác nhận',
    shipping: 'Đang giao',
    delivered: 'Đã giao',
    cancelled: 'Đã hủy',
    returned: 'Đã hoàn hàng',
}

const filters = [
    { value: 'all', label: 'Tất cả', Icon: LayoutGrid },
    { value: 'pending', label: 'Chờ xác nhận', Icon: Clock3 },
    { value: 'confirmed', label: 'Đã xác nhận', Icon: Check },
    { value: 'shipping', label: 'Đang giao', Icon: Truck },
    { value: 'delivered', label: 'Đã giao', Icon: PackageCheck },
    { value: 'cancelled', label: 'Đã hủy', Icon: X },
    { value: 'returned', label: 'Đã hoàn hàng', Icon: RotateCcw },
]
const dateFormat = (value) => {
    if (!value) return '—'

    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return '—'

    return date.toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    })
}

const getOrderItems = (order) => (
    Array.isArray(order.items) ? order.items : []
)

export default function Orders({ onBack, onOpenOrder, onOpenProduct, onRequestReturn, onBuyAgain }) {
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
                    : response?.items || response?.orders || response?.data?.items || response?.data?.orders || []

                if (active) setOrders(Array.isArray(data) ? data : [])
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
            <button
                className="order-back-link"
                type="button"
                onClick={() => onBack?.()}
            >
                <ArrowLeft size={19} strokeWidth={1.8} />
                Quay lại tài khoản
            </button>

            <header className="order-hero">
                <p className="order-eyebrow">MY FOURY</p>
                <h1>Đơn hàng của tôi</h1>
                <p>Theo dõi và quản lý tất cả đơn hàng bạn đã đặt.</p>
                <span className="order-hero-shape order-hero-shape-left" aria-hidden="true" />
                <span className="order-hero-shape order-hero-shape-right" aria-hidden="true" />
            </header>

            <nav className="order-filters" aria-label="Lọc đơn hàng">
               {filters.map(({ value, label, Icon }) => (
                    <button
                        key={value}
                        type="button"
                        className={`order-filter ${filter === value ? 'is-active' : ''}`}
                        aria-pressed={filter === value}
                        onClick={() => setFilter(value)}
                    >
                        <Icon className="order-filter-icon" size={19} strokeWidth={1.8} />
                        {label}
                    </button>   
                ))}
            </nav>

            {loading && (
                <div className="order-message" role="status">
                    <span className="order-loading-dot" />
                    Đang tải đơn hàng...
                </div>
            )}

            {!loading && error && (
                <div className="order-error" role="alert">
                    Không thể tải đơn hàng: {error}
                </div>
            )}

            {!loading && !error && visibleOrders.length === 0 && (
                <div className="order-empty">
                    <div className="order-empty-icon">
                        <Heart size={38} strokeWidth={1.5} />
                    </div>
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
                    {visibleOrders.map((order) => {
                        const items = getOrderItems(order)
                        const previewItems = items.slice(0, 2)
                        const remainingCount = Math.max(items.length - previewItems.length, 0)

                        return (
                            <article className="order-card" key={order.order_id}>
                                <div className="order-product-previews">
                                    {previewItems.length > 0 ? previewItems.map((item, index) => {
                                        const image = item.image || item.product_image || item.image_url
                                        const name = item.product_name || item.name || 'Sản phẩm'

                                        return (
                                            <div className="order-product-image" key={item.order_item_id || index}>
                                                {image ? (
                                                    <img src={image} alt={name} />
                                                ) : (
                                                    <span className="order-product-placeholder">F</span>
                                                )}
                                                {index === previewItems.length - 1 && remainingCount > 0 && (
                                                    <span className="order-more-count">+{remainingCount}</span>
                                                )}
                                            </div>
                                        )
                                    }) : (
                                        <div className="order-product-image">
                                            <span className="order-product-placeholder">F</span>
                                        </div>
                                    )}
                                </div>

                                <div className="order-card-content">
                                    <div className="order-card-heading">
                                        <h2>MÃ ĐƠN HÀNG <strong>#{order.order_id}</strong></h2>
                                        <span className={`order-status status-${order.status}`}>
                                            <span className="order-status-mark" aria-hidden="true" />
                                            {labels[order.status] || order.status || 'Chưa cập nhật'}
                                        </span>
                                    </div>

                                    <div className="order-card-meta">
                                        <span>
                                             <CalendarDays className="order-meta-icon" size={17} />
                                            {dateFormat(order.created_at)}
                                        </span>
                                        <i aria-hidden="true" />
                                        <span>
                                            <UsersRound className="order-meta-icon" size={17} />
                                            {items.reduce((total, item) => total + (Number(item.quantity) || 0), 0)} sản phẩm
                                        </span>
                                        <i aria-hidden="true" />
                                        <span>
                                             <CreditCard className="order-meta-icon" size={17} />
                                            {order.payment_method || 'COD'}
                                        </span>
                                    </div>

                                    <div className="order-card-bottom">
                                        <strong className="order-total">{formatPrice(order.total_amount)}</strong>
                                        <div className="order-card-actions">
                                            <button className="order-detail-button" type="button" onClick={() => onOpenOrder?.(order.order_id)}>
                                                Xem chi tiết <ChevronRight size={18} strokeWidth={2} />
                                            </button>
                                            {order.status === 'delivered' && (
                                                <>
                                                    <button className="order-action-button order-buy-again-button" type="button" onClick={() => onBuyAgain?.(items)}>
                                                        <ShoppingBag size={16} /> Mua lại
                                                    </button>
                                                    <button className="order-action-button order-return-button" type="button" onClick={() => onRequestReturn?.(order.order_id)}>
                                                        <RotateCcw size={16} /> Trả hàng / Hoàn tiền
                                                    </button>
                                                    {(items[0]?.product_id || items[0]?.product?.product_id) && (
                                                        <button className="order-action-button order-review-button" type="button" onClick={() => onOpenProduct?.(items[0].product_id || items[0].product?.product_id, items[0].order_item_id)}>
                                                            <Star size={16} /> Đánh giá
                                                        </button>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </article>
                        )
                    })}
                </div>
            )}
        </main>
    )
}
