import { useEffect, useMemo, useState } from 'react'
import { useCart } from '../../hooks/useCart.js'
import { formatPrice } from '../../components/shop/ProductCard.jsx'
import { resolveMediaUrl } from '../../services/apiClient.js'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { getMyVouchers } from '../../services/voucherService.js'
import '../../styles/Cart.css'

export default function Cart({ onBack, onCheckout, onOpenAuth }) {
    const { isAuthenticated } = useAuth()
    const { items, changeQuantity, removeItem, totalItems } = useCart()
    const [selectedIds, setSelectedIds] = useState(() => new Set())
    const [error, setError] = useState('')
    const [vouchers, setVouchers] = useState([])
    const [selectedVoucherId, setSelectedVoucherId] = useState(null)
    const [voucherLoading, setVoucherLoading] = useState(false)
    const [voucherError, setVoucherError] = useState('')
    const [showAllVouchers, setShowAllVouchers] = useState(false)
    const [currentPage, setCurrentPage] = useState(1)
    const ITEMS_PER_PAGE = 5

    const totalPages = Math.max(1, Math.ceil(items.length / ITEMS_PER_PAGE))
    const visibleItems = useMemo(
        () => items.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE),
        [items, currentPage]
    )

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages)
        }
    }, [currentPage, totalPages])

    useEffect(() => {
        if (!isAuthenticated) {
            setVouchers([])
            setSelectedVoucherId(null)
            return
        }
        let active = true
        setVoucherLoading(true)
        getMyVouchers()
            .then(data => { if (active) setVouchers(Array.isArray(data) ? data : []) })
            .catch(err => { if (active) setVoucherError(err.message || 'Không thể tải voucher.') })
            .finally(() => { if (active) setVoucherLoading(false) })
        return () => { active = false }
    }, [isAuthenticated])

    const selectedItems = useMemo(
        () => items.filter((item) => selectedIds.has(item.id)),
        [items, selectedIds]
    )

    const selectedSubtotal = useMemo(
        () => selectedItems.reduce(
            (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0),
            0
        ),
        [selectedItems]
    )

    const selectedVoucher = useMemo(
        () => vouchers.find(
            item => Number(item.user_voucher_id) === Number(selectedVoucherId)
        ) || null,
        [vouchers, selectedVoucherId]
    )

    const voucherDiscount = useMemo(() => {
        if (!selectedVoucher?.voucher) return 0

        const voucher = selectedVoucher.voucher
        const minOrderAmount = Number(voucher.min_order_amount || 0)

        if (selectedSubtotal < minOrderAmount) return 0

        const discountValue = Number(voucher.discount_value || 0)
        let discount = voucher.discount_type === 'percent'
            ? selectedSubtotal * discountValue / 100
            : discountValue

        const maxDiscount = Number(
            voucher.max_discount_amount ??
            voucher.maximum_discount ??
            voucher.max_discount ??
            0
        )

        if (voucher.discount_type === 'percent' && maxDiscount > 0) {
            discount = Math.min(discount, maxDiscount)
        }

        return Math.max(0, Math.min(Math.round(discount), selectedSubtotal))
    }, [selectedVoucher, selectedSubtotal])

    const estimatedTotal = Math.max(0, selectedSubtotal - voucherDiscount)

    const allSelected = items.length > 0 && items.every((item) => selectedIds.has(item.id))

    function toggleSelectAll() {
        setSelectedIds(
            allSelected
                ? new Set()
                : new Set(items.map((item) => item.id))
        )
    }

    function toggleSelect(id) {
        setSelectedIds((current) => {
            const next = new Set(current)
            if (next.has(id)) next.delete(id)
            else next.add(id)
            return next
        })
    }

    async function change(id, quantity) {
        setError('')

        try {
            if (quantity < 1) {
                await removeItem(id)
                setSelectedIds((current) => {
                    const next = new Set(current)
                    next.delete(id)
                    return next
                })
                return
            }

            await changeQuantity(id, quantity)
        } catch (err) {
            setError(err.message || 'Không thể cập nhật giỏ hàng.')
        }
    }

    async function removeSelected() {
        if (!selectedIds.size) return

        setError('')

        try {
            for (const id of selectedIds) {
                await removeItem(id)
            }
            setSelectedIds(new Set())
        } catch (err) {
            setError(err.message || 'Không thể xóa sản phẩm đã chọn.')
        }
    }

    function checkout() {
        if (!selectedItems.length) return
        if (selectedVoucherId && !isAuthenticated) { onOpenAuth?.(); return }
        onCheckout?.(selectedItems, selectedVoucherId)
    }

    if (items.length === 0) {
        return (
            <main className="page-container foury-cart-page">
                <button className="foury-cart-back" onClick={onBack}>
                    <i className="fa-solid fa-arrow-left" />
                    Tiếp tục mua sắm
                </button>

                <div className="foury-cart-empty">
                    <div className="foury-cart-empty-icon">
                        <i className="fa-solid fa-bag-shopping" />
                    </div>
                    <p className="section-eyebrow">FOURY SHOPPING</p>
                    <h1>Giỏ hàng đang trống</h1>
                    <p>Những thiết kế yêu thích đang chờ bạn khám phá.</p>
                    <button className="foury-cart-primary" onClick={onBack}>
                        Khám phá sản phẩm
                    </button>
                </div>
            </main>
        )
    }

    return (
        <main className="page-container foury-cart-page">
            <button className="foury-cart-back" onClick={onBack}>
                <i className="fa-solid fa-arrow-left" />
                Tiếp tục mua sắm
            </button>

            <header className="foury-cart-heading">
                <p className="section-eyebrow">FOURY · YOUR SELECTION</p>
                <h1>Giỏ hàng của bạn <span>({totalItems})</span></h1>
                <div className="foury-cart-heading-line" />
                <p>Những lựa chọn dành riêng cho phong cách của bạn.</p>
            </header>

            {error && <p className="form-error foury-cart-error">{error}</p>}

            <div className="foury-cart-layout">
                <section className="foury-cart-products">
                    <div className="foury-cart-toolbar">
                        <label className="foury-cart-check">
                            <input
                                type="checkbox"
                                checked={allSelected}
                                onChange={toggleSelectAll}
                            />
                            <span className="foury-cart-checkmark" />
                            <span>Chọn tất cả <small>({selectedIds.size} sản phẩm)</small></span>
                        </label>

                        <button
                            type="button"
                            className="foury-cart-remove-selected"
                            onClick={removeSelected}
                            disabled={!selectedIds.size}
                        >
                            <i className="fa-regular fa-trash-can" />
                            Xóa đã chọn ({selectedIds.size})
                        </button>
                    </div>

                    <div className="foury-cart-list">
                        {visibleItems.map((item) => {
                            const stock = Number(item.stock_quantity || 0)
                            const canIncrease = !stock || item.quantity < stock

                            return (
                                <article className="foury-cart-item" key={item.id}>
                                    <label className="foury-cart-check foury-cart-item-check">
                                        <input
                                            type="checkbox"
                                            checked={selectedIds.has(item.id)}
                                            onChange={() => toggleSelect(item.id)}
                                        />
                                        <span className="foury-cart-checkmark" />
                                        <span className="foury-cart-sr-only">
                                            Chọn {item.name}
                                        </span>
                                    </label>

                                    <div className="foury-cart-image">
                                        {item.image ? (
                                            <img
                                                src={resolveMediaUrl(item.image)}
                                                alt={item.name}
                                                loading="lazy"
                                            />
                                        ) : (
                                            <div className="foury-cart-image-placeholder">
                                                <i className="fa-solid fa-shirt" />
                                            </div>
                                        )}
                                    </div>

                                    <div className="foury-cart-item-content">
                                        <div className="foury-cart-item-main">
                                            <div className="foury-cart-item-copy">
                                                <h2>{item.name}</h2>
                                                <p>
                                                    {[item.color, item.size].filter(Boolean).join(' · ') || 'Phân loại mặc định'}
                                                </p>
                                            </div>

                                            <button
                                                type="button"
                                                className="foury-cart-remove"
                                                onClick={() => change(item.id, 0)}
                                                aria-label={`Xóa ${item.name}`}
                                                title="Xóa sản phẩm"
                                            >
                                                <i className="fa-regular fa-trash-can" />
                                            </button>
                                        </div>

                                        <div className="foury-cart-item-bottom">
                                            <div className="foury-cart-price">
                                                {formatPrice(item.price)}
                                            </div>

                                            <div className="foury-cart-quantity" aria-label="Điều chỉnh số lượng">
                                                <button
                                                    type="button"
                                                    onClick={() => change(item.id, item.quantity - 1)}
                                                    aria-label="Giảm số lượng"
                                                >
                                                    −
                                                </button>
                                                <span>{item.quantity}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => change(item.id, item.quantity + 1)}
                                                    disabled={!canIncrease}
                                                    aria-label="Tăng số lượng"
                                                >
                                                    +
                                                </button>
                                            </div>

                                            <strong className="foury-cart-line-total">
                                                {formatPrice(Number(item.price || 0) * Number(item.quantity || 0))}
                                            </strong>
                                        </div>
                                    </div>
                                </article>
                            )
                        })}
                    </div>

                    <div className="foury-cart-list-footer">
                        <span>{selectedItems.length} / {items.length} sản phẩm được chọn</span>

                        {totalPages > 1 && (
                            <nav className="foury-cart-pagination" aria-label="Phân trang giỏ hàng">
                                <button
                                    type="button"
                                    className="foury-cart-page-arrow"
                                    aria-label="Trang trước"
                                    disabled={currentPage === 1}
                                    onClick={() => setCurrentPage(page => Math.max(1, page - 1))}
                                >
                                    <i className="fa-solid fa-chevron-left" />
                                </button>

                                <span className="foury-cart-page-current">
                                    {currentPage}
                                </span>

                                <button
                                    type="button"
                                    className="foury-cart-page-arrow"
                                    aria-label="Trang tiếp theo"
                                    disabled={currentPage === totalPages}
                                    onClick={() => setCurrentPage(page => Math.min(totalPages, page + 1))}
                                >
                                    <i className="fa-solid fa-chevron-right" />
                                </button>
                            </nav>
                        )}

                        <button type="button" onClick={onBack}>
                            Tiếp tục chọn đồ
                            <i className="fa-solid fa-arrow-right" />
                        </button>
                    </div>
                </section>

                <aside className="foury-cart-summary">
                    <div className="foury-cart-summary-heading">
                        <p className="section-eyebrow">ORDER SUMMARY</p>
                        <h2>Tóm tắt đơn hàng</h2>
                    </div>

                    <div className="foury-cart-summary-row">
                        <span>Sản phẩm đã chọn</span>
                        <strong>{selectedItems.length}</strong>
                    </div>

                    <div className="foury-cart-summary-row">
                        <span>Tổng số lượng</span>
                        <strong>
                            {selectedItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0)}
                        </strong>
                    </div>

                    <div className="foury-cart-voucher">
                        <label>VOUCHER CỦA BẠN</label>
                        {!isAuthenticated ? (
                            <div className="foury-voucher-login">
                                <p>Đăng nhập để xem và sử dụng voucher được cấp riêng cho bạn.</p>
                                <button type="button" onClick={onOpenAuth}>Đăng nhập</button>
                            </div>
                        ) : voucherLoading ? (
                            <p>Đang tải voucher...</p>
                        ) : voucherError ? (
                            <p className="form-error">{voucherError}</p>
                        ) : vouchers.filter(v => v.status === 'available').length === 0 ? (
                            <p>Bạn chưa có voucher khả dụng.</p>
                        ) : (
                            <div className="foury-voucher-list">
                                {vouchers
                                    .filter(v => v.status === 'available')
                                    .slice(0, showAllVouchers ? undefined : 3)
                                    .map(userVoucher => {
                                    const voucher = userVoucher.voucher
                                    const eligible = selectedSubtotal >= Number(voucher.min_order_amount || 0)
                                    const selected = Number(selectedVoucherId) === Number(userVoucher.user_voucher_id)
                                    return (
                                        <label className={`foury-voucher-option ${selected ? 'selected' : ''} ${!eligible ? 'disabled' : ''}`} key={userVoucher.user_voucher_id}>
                                            <input type="radio" name="foury-voucher" checked={selected} disabled={!eligible} onChange={() => setSelectedVoucherId(userVoucher.user_voucher_id)} />
                                            <span className="foury-voucher-option-content">
                                                <strong>{voucher.title || voucher.code}</strong>
                                                <small>{voucher.discount_type === 'percent' ? `Giảm ${Number(voucher.discount_value)}%` : `Giảm ${formatPrice(voucher.discount_value)}`}</small>
                                                <small>Đơn tối thiểu {formatPrice(voucher.min_order_amount)}</small>
                                                {!eligible && <small>Chưa đủ điều kiện đơn hàng</small>}
                                            </span>
                                        </label>
                                    )
                                })}
                                {vouchers.filter(v => v.status === 'available').length > 3 && (
                                    <button
                                        type="button"
                                        className="foury-voucher-show-more"
                                        onClick={() => setShowAllVouchers(current => !current)}
                                    >
                                        {showAllVouchers
                                            ? 'Thu gọn'
                                            : `Xem thêm (${vouchers.filter(v => v.status === 'available').length - 3} voucher)`}
                                    </button>
                                )}
                                {selectedVoucherId && <button type="button" className="foury-voucher-remove" onClick={() => setSelectedVoucherId(null)}>Bỏ chọn voucher</button>}
                            </div>
                        )}
                    </div>

                    <div className="foury-cart-summary-total">
                        <span>Tạm tính</span>
                        <strong>{formatPrice(selectedSubtotal)}</strong>
                    </div>

                    {selectedVoucherId && (
                        <div className="foury-cart-summary-total">
                            <span>Giảm giá voucher</span>
                            <strong style={{ color: voucherDiscount > 0 ? '#a77c83' : 'inherit' }}>
                                {voucherDiscount > 0
                                    ? `-${formatPrice(voucherDiscount)}`
                                    : formatPrice(0)}
                            </strong>
                        </div>
                    )}

                    <div className="foury-cart-summary-total">
                        <span>Tổng tạm tính</span>
                        <strong>{formatPrice(estimatedTotal)}</strong>
                    </div>

                    <p className="foury-cart-shipping-note">
                        Phí vận chuyển sẽ được tính ở bước thanh toán. Tổng tiền cuối cùng sẽ được xác nhận tại bước này.
                    </p>

                    <button
                        type="button"
                        className="foury-cart-primary foury-cart-checkout"
                        onClick={checkout}
                        disabled={!selectedItems.length}
                    >
                        <i className="fa-solid fa-bag-shopping" />
                        Thanh toán ({selectedItems.length})
                    </button>

                    <div className="foury-cart-secure-note">
                        <i className="fa-solid fa-shield-heart" />
                        <span>Mua sắm an tâm cùng Foury</span>
                    </div>
                </aside>
            </div>
        </main>
    )
}
