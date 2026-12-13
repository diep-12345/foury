
import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { useCart } from '../../contexts/CartContext.jsx'
import { formatPrice } from '../../components/shop/ProductCard.jsx'
import { createOrder } from '../../services/orderService.js'


export default function Checkout({ onBack, onOpenAuth }) {
    const { isAuthenticated, user } = useAuth()
    const { items, subtotal, clearCart } = useCart()

    const [form, setForm] = useState({
        shipping_name: user?.full_name || '',
        shipping_phone: user?.phone || '',
        shipping_address: '',
        payment_method: 'COD',
        note: ''
    })

    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)
    const [order, setOrder] = useState(null)

    function handleChange(e) {
        const { name, value } = e.target
        setForm(prev => ({
            ...prev,
            [name]: value
        }))
    }

    async function submit(e) {
        e.preventDefault()
        setError('')

        if (!isAuthenticated) {
            onOpenAuth()
            return
        }

        if (!items.length) {
            setError('Giỏ hàng đang trống.')
            return
        }

        if (!form.shipping_name.trim() || !form.shipping_phone.trim() || !form.shipping_address.trim()) {
            setError('Vui lòng nhập đầy đủ thông tin giao hàng.')
            return
        }

        setBusy(true)

        try {
            const result = await createOrder({
                shipping_name: form.shipping_name.trim(),
                shipping_phone: form.shipping_phone.trim(),
                shipping_address: form.shipping_address.trim(),
                payment_method: 'COD',
                note: form.note.trim() || null
            })

            setOrder(result?.order || result)

            await clearCart()
        } catch (err) {
            if (err.status === 404) {
                setError('API đặt hàng chưa được đăng ký trong Backend. Vui lòng kích hoạt router /api/orders trước khi đặt hàng.')
            } else if (err.status === 401) {
                setError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
            } else {
                setError(err.message || 'Không thể đặt hàng. Vui lòng thử lại.')
            }
        } finally {
            setBusy(false)
        }
    }

    if (order) {
        return (
            <main className="page-container checkout-page">
                <section className="order-success">
                    <h1>Đặt hàng thành công</h1>
                    <p>
                        Mã đơn hàng: #{order.order_id || order.id || 'Đã tạo'}
                    </p>
                    <p>Phương thức thanh toán: COD</p>
                    <button className="primary-button" onClick={onBack}>
                        Tiếp tục mua sắm
                    </button>
                </section>
            </main>
        )
    }

    return (
        <main className="page-container checkout-page">
            <button className="back-link" onClick={onBack}>
                ← Quay lại giỏ hàng
            </button>

            <header className="store-title">
                <p className="section-eyebrow">SECURE CHECKOUT</p>
                <h1>Thanh toán</h1>
                <p>Kiểm tra thông tin nhận hàng trước khi đặt đơn.</p>
            </header>

            {!isAuthenticated && (
                <p className="form-error">
                    Bạn cần đăng nhập để đặt hàng.{' '}
                    <button className="text-link" onClick={onOpenAuth}>
                        Đăng nhập
                    </button>
                </p>
            )}

            <div className="checkout-layout">
                <form className="checkout-form" onSubmit={submit}>
                    <h2>Thông tin giao hàng</h2>

                    <label>
                        Người nhận
                        <input
                            name="shipping_name"
                            required
                            minLength="2"
                            value={form.shipping_name}
                            onChange={handleChange}
                        />
                    </label>

                    <label>
                        Số điện thoại
                        <input
                            name="shipping_phone"
                            required
                            pattern="(03|05|07|08|09)[0-9]{8}"
                            value={form.shipping_phone}
                            onChange={handleChange}
                        />
                    </label>

                    <label>
                        Địa chỉ nhận hàng
                        <textarea
                            name="shipping_address"
                            required
                            minLength="5"
                            value={form.shipping_address}
                            onChange={handleChange}
                        />
                    </label>

                    <label>
                        Ghi chú
                        <textarea
                            name="note"
                            value={form.note}
                            onChange={handleChange}
                        />
                    </label>

                    <h3>Phương thức thanh toán</h3>

                    <label className="payment-option">
                        <input
                            type="radio"
                            checked={form.payment_method === 'COD'}
                            onChange={() => setForm(prev => ({
                                ...prev,
                                payment_method: 'COD'
                            }))}
                        />
                        Thanh toán khi nhận hàng (COD)
                    </label>

                    {error && <p className="form-error">{error}</p>}

                    <button
                        className="primary-button"
                        type="submit"
                        disabled={busy || !items.length}
                    >
                        {busy ? 'Đang gửi đơn...' : 'Xác nhận đặt hàng'}
                    </button>
                </form>

                <aside className="checkout-summary">
                    <h2>Đơn hàng của bạn</h2>

                    {items.map(item => (
                        <div className="summary-item" key={item.id}>
                            <span>
                                {item.name} · {item.color} / {item.size} × {item.quantity}
                            </span>

                            <strong>
                                {formatPrice(item.price * item.quantity)}
                            </strong>
                        </div>
                    ))}

                    <div className="summary-total">
                        <span>Tổng cộng</span>
                        <strong>{formatPrice(subtotal)}</strong>
                    </div>
                </aside>
            </div>
        </main>
    )
}
