
import { useState } from 'react'
import { useCart } from '../../contexts/CartContext.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'

const formatPrice = (price) =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(Number(price) || 0)

export default function Checkout({ onBack }) {
  const cart = useCart()
  const { user } = useAuth()

  const items = cart.items || cart.cartItems || []
  const total = Number(cart.totalPrice ?? cart.subtotal ?? 0)

  const [form, setForm] = useState({
    shipping_name: user?.full_name || '',
    shipping_phone: user?.phone || '',
    shipping_address: '',
    payment_method: 'COD',
    note: '',
  })

  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }))

    setErrors((prev) => ({
      ...prev,
      [name]: '',
    }))

    setMessage('')
  }

  const validate = () => {
    const nextErrors = {}

    if (!form.shipping_name.trim()) {
      nextErrors.shipping_name = 'Vui lòng nhập họ tên người nhận.'
    }

    if (!/^(0|\+84)[0-9]{9,10}$/.test(form.shipping_phone.trim())) {
      nextErrors.shipping_phone = 'Số điện thoại không hợp lệ.'
    }

    if (!form.shipping_address.trim()) {
      nextErrors.shipping_address = 'Vui lòng nhập địa chỉ nhận hàng.'
    }

    setErrors(nextErrors)

    return Object.keys(nextErrors).length === 0
  }

  const getProductInfo = (item) => {
    const product = item.product || item

    return {
      name: product.name || product.product_name || 'Sản phẩm',
      image:
        item.image ||
        item.image_url ||
        product.image_url ||
        product.thumbnail_url ||
        product.main_image ||
      '',
      price: Number(
        item.price ??
        item.unit_price ??
        product.sale_price ??
        product.price ??
        0
      ),
      quantity: Number(item.quantity) || 1,
      variant:
        item.variant_info ||
        item.variant?.name ||
        [item.color, item.size].filter(Boolean).join(' - '),
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setMessage('')

    if (!validate()) return

    if (!items.length) {
      setMessage('Giỏ hàng đang trống. Vui lòng thêm sản phẩm trước khi thanh toán.')
      return
    }

    setSubmitting(true)

    try {
      setMessage(
        'Thông tin giao hàng hợp lệ. Tuy nhiên, Backend hiện chưa cung cấp API tạo đơn hàng nên đơn hàng chưa được lưu. Giỏ hàng của bạn vẫn được giữ nguyên.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="checkout-page page-container">
      <button type="button" className="back-link" onClick={onBack}>
        ← Quay lại
      </button>

      <div className="checkout-heading">
        <p className="section-eyebrow">SOLEA ONLINE STORE</p>
        <h1>Thanh toán</h1>
        <p>Hoàn tất thông tin để chuẩn bị đơn hàng của bạn.</p>
      </div>

      {message && (
        <div className="form-error" role="status">
          {message}
        </div>
      )}

      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={handleSubmit}>
          <section className="checkout-section">
            <h2>Thông tin giao hàng</h2>

            <label>
              Họ và tên người nhận
              <input
                type="text"
                name="shipping_name"
                value={form.shipping_name}
                onChange={handleChange}
                placeholder="Nhập họ và tên"
              />
              {errors.shipping_name && (
                <span className="form-error">{errors.shipping_name}</span>
              )}
            </label>

            <label>
              Số điện thoại
              <input
                type="tel"
                name="shipping_phone"
                value={form.shipping_phone}
                onChange={handleChange}
                placeholder="Nhập số điện thoại"
              />
              {errors.shipping_phone && (
                <span className="form-error">{errors.shipping_phone}</span>
              )}
            </label>

            <label>
              Địa chỉ nhận hàng
              <textarea
                name="shipping_address"
                value={form.shipping_address}
                onChange={handleChange}
                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
                rows={3}
              />
              {errors.shipping_address && (
                <span className="form-error">{errors.shipping_address}</span>
              )}
            </label>

            <label>
              Ghi chú đơn hàng
              <textarea
                name="note"
                value={form.note}
                onChange={handleChange}
                placeholder="Ghi chú cho người bán (nếu có)"
                rows={2}
              />
            </label>
          </section>

          <section className="checkout-section">
            <h2>Phương thức thanh toán</h2>

            <label className="payment-option">
              <input
                type="radio"
                name="payment_method"
                value="COD"
                checked={form.payment_method === 'COD'}
                onChange={handleChange}
              />
              <span>
                <strong>Thanh toán khi nhận hàng (COD)</strong>
                <small>Thanh toán trực tiếp khi nhận được sản phẩm.</small>
              </span>
            </label>

            <label className="payment-option">
              <input
                type="radio"
                name="payment_method"
                value="VNPAY"
                checked={form.payment_method === 'VNPAY'}
                onChange={handleChange}
              />
              <span>
                <strong>VNPay</strong>
                <small>Thanh toán trực tuyến qua VNPay.</small>
              </span>
            </label>

            <label className="payment-option">
              <input
                type="radio"
                name="payment_method"
                value="MOMO"
                checked={form.payment_method === 'MOMO'}
                onChange={handleChange}
              />
              <span>
                <strong>MoMo</strong>
                <small>Thanh toán trực tuyến qua ví MoMo.</small>
              </span>
            </label>
          </section>

          <button
            type="submit"
            className="primary-button full-button"
            disabled={submitting || items.length === 0}
          >
            {submitting ? 'Đang xử lý...' : 'Xác nhận đặt hàng'}
          </button>
        </form>

        <aside className="checkout-order">
          <h2>Đơn hàng của bạn</h2>

          {items.length === 0 ? (
            <p className="empty-inline">Giỏ hàng đang trống.</p>
          ) : (
            items.map((item, index) => {
              const product = getProductInfo(item)

              return (
                <div
                  className="checkout-item"
                  key={item.cart_item_id || item.id || index}
                >
                  {product.image ? (
                    <img src={product.image} alt={product.name} />
                  ) : (
                    <div className="checkout-item-placeholder">S</div>
                  )}

                  <div>
                    <strong>{product.name}</strong>
                    {product.variant && <p>{product.variant}</p>}
                    <p>Số lượng: {product.quantity}</p>
                    <strong>{formatPrice(product.price * product.quantity)}</strong>
                  </div>
                </div>
              )
            })
          )}

          <div className="checkout-total">
            <span>Tạm tính</span>
            <strong>{formatPrice(total)}</strong>
          </div>

          <div className="checkout-total">
            <span>Phí vận chuyển</span>
            <strong>Chưa tính</strong>
          </div>

          <div className="checkout-total final">
            <span>Tổng cộng</span>
            <strong>{formatPrice(total)}</strong>
          </div>
        </aside>
      </div>
    </main>
  )
}
