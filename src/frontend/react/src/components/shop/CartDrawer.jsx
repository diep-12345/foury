
import { useEffect, useState } from 'react'
import { useCart } from '../../contexts/CartContext.jsx'

function formatPrice(value) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(Number(value) || 0)
}

export default function CartDrawer({
  isOpen,
  onClose,
  onCheckout,
}) {
  const {
    items,
    count,
    total,
    loading,
    syncError,
    updateQuantity,
    removeItem,
    refreshCart,
  } = useCart()

  const [actionError, setActionError] = useState('')
  const [processingKey, setProcessingKey] = useState(null)

  useEffect(() => {
    if (isOpen) {
      setActionError('')
      refreshCart().catch(() => {})
    }
  }, [isOpen, refreshCart])

  if (!isOpen) return null

  async function handleUpdate(item, quantity) {
    setActionError('')
    setProcessingKey(item.key)

    try {
      await updateQuantity(item.key, quantity)
    } catch (error) {
      setActionError(error.message || 'Không thể cập nhật số lượng.')
    } finally {
      setProcessingKey(null)
    }
  }

  async function handleRemove(item) {
    setActionError('')
    setProcessingKey(item.key)

    try {
      await removeItem(item.key)
    } catch (error) {
      setActionError(error.message || 'Không thể xóa sản phẩm.')
    } finally {
      setProcessingKey(null)
    }
  }

  function handleCheckout() {
    if (items.length === 0 || loading || processingKey) return
    onCheckout?.()
  }

  return (
    <div className="modal-backdrop cart-backdrop" onClick={onClose}>
      <aside
        className="cart-drawer"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="drawer-heading">
          <div>
            <p className="section-eyebrow">YOUR SHOPPING BAG</p>
            <h2>Giỏ hàng ({count})</h2>
          </div>

          <button
            className="modal-close"
            onClick={onClose}
            aria-label="Đóng giỏ hàng"
          >
            ×
          </button>
        </div>

        {(actionError || syncError) && (
          <p className="form-error">
            {actionError || syncError}
          </p>
        )}

        {loading ? (
          <div className="cart-loading">
            <p>Đang đồng bộ giỏ hàng...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="cart-empty">
            <span>♡</span>
            <h3>Giỏ hàng đang trống</h3>
            <p>Hãy chọn một món đồ yêu thích từ Soléa nhé.</p>

            <button
              className="primary-button"
              onClick={onClose}
            >
              Tiếp tục mua sắm
            </button>
          </div>
        ) : (
          <>
            <div className="cart-list">
              {items.map((item) => {
                const busy = processingKey === item.key
                const stock = Number(item.stock_quantity) || 99

                return (
                  <article className="cart-line" key={item.key}>
                    {item.image ? (
                      <img src={item.image} alt={item.name} />
                    ) : (
                      <div className="cart-line-placeholder">
                        <i className="fa-solid fa-shirt" />
                      </div>
                    )}

                    <div className="cart-line-info">
                      <h3>{item.name}</h3>

                      {(item.color || item.size) && (
                        <p>
                          {item.color && `Màu: ${item.color}`}
                          {item.color && item.size && ' · '}
                          {item.size && `Size: ${item.size}`}
                        </p>
                      )}

                      <strong>{formatPrice(item.price)}</strong>

                      <div className="quantity-control">
                        <button
                          type="button"
                          disabled={busy || item.quantity <= 1}
                          onClick={() =>
                            handleUpdate(item, item.quantity - 1)
                          }
                        >
                          −
                        </button>

                        <span>{item.quantity}</span>

                        <button
                          type="button"
                          disabled={busy || item.quantity >= stock}
                          onClick={() =>
                            handleUpdate(item, item.quantity + 1)
                          }
                        >
                          +
                        </button>

                        <button
                          type="button"
                          className="remove-line"
                          disabled={busy}
                          onClick={() => handleRemove(item)}
                        >
                          {busy ? 'Đang xử lý...' : 'Xóa'}
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>

            <div className="cart-summary">
              <div>
                <span>Tạm tính</span>
                <strong>{formatPrice(total)}</strong>
              </div>

              <p>Phí vận chuyển sẽ được tính ở bước thanh toán.</p>

              <button
                type="button"
                className="primary-button full-button"
                disabled={items.length === 0 || loading || Boolean(processingKey)}
                onClick={handleCheckout}
              >
                Tiến hành thanh toán
              </button>

              <button
                type="button"
                className="secondary-button full-button"
                onClick={onClose}
              >
                Tiếp tục mua sắm
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
