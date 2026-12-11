import { useState } from 'react'
import { useCart } from '../../contexts/CartContext.jsx'
import { formatPrice } from './ProductCard.jsx'

export default function CartDrawer({ isOpen, onClose, onCheckout }) {
    const { items, subtotal, changeQuantity, removeItem, totalItems } = useCart()
    const [error, setError] = useState('')
    if (!isOpen) return null
    async function change(id, quantity) {
        setError('')
        try { if (quantity < 1) await removeItem(id); else await changeQuantity(id, quantity) }
        catch (err) { setError(err.message) }
    }
    return <div className="drawer-backdrop" onMouseDown={onClose}>
        <aside className="cart-drawer" onMouseDown={e => e.stopPropagation()}>
            <header className="drawer-heading"><div><h2>Giỏ hàng của bạn</h2><p>{totalItems} sản phẩm</p></div><button onClick={onClose} aria-label="Đóng">×</button></header>
            {error && <p className="form-error">{error}</p>}
            <div className="drawer-items">
                {!items.length ? <div className="empty-state"><p>Giỏ hàng đang trống.</p><button className="primary-button" onClick={onClose}>Tiếp tục mua sắm</button></div> :
                    items.map(item => <article className="drawer-item" key={item.id}>
                        <div className="drawer-item-image">{item.image ? <img src={item.image} alt={item.name} /> : <i className="fa-solid fa-shirt" />}</div>
                        <div className="drawer-item-info"><strong>{item.name}</strong><span>{item.color} · {item.size}</span><b>{formatPrice(item.price)}</b>
                            <div className="quantity-control"><button onClick={() => change(item.id, item.quantity - 1)}>−</button><span>{item.quantity}</span><button onClick={() => change(item.id, item.quantity + 1)} disabled={item.quantity >= item.stock_quantity}>+</button><button className="remove-item" onClick={() => change(item.id, 0)}>Xóa</button></div>
                        </div>
                    </article>)}
            </div>
            {items.length > 0 && <footer className="drawer-footer"><div><span>Tạm tính</span><strong>{formatPrice(subtotal)}</strong></div><button className="primary-button" onClick={onCheckout}>Tiến hành đặt hàng</button></footer>}
        </aside>
    </div>
}
