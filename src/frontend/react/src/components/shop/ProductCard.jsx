import { useEffect, useMemo, useRef, useState } from 'react'
import { resolveMediaUrl } from '../../services/apiClient.js'
import { getProductReviews } from '../../services/reviewService.js'
import { getProductDetail } from '../../services/productService.js'
import { useCart } from '../../contexts/CartContext.jsx'
import { useFavorites } from '../../hooks/useFavorites.js'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { getMyVouchers } from '../../services/voucherService.js'
import LoginRequiredModal from '../common/LoginRequiredModal.jsx'
import '../../styles/ProductCard.css'
import { triggerHeartEffect } from '../../utils/heartEffects.js'

export function formatPrice(value) {
    return new Intl.NumberFormat('vi-VN').format(Number(value || 0)) + 'đ'
}

const productVoucherCache = new Map()

function extractProduct(response) {
    return (
        response?.product ??
        response?.data?.product ??
        response?.data ??
        response
    )
}

export default function ProductCard({ product, onClick, onOpenAuth }) {
    const { addItem } = useCart()
    const { user, isAuthenticated } = useAuth()
    const { isFavorite, toggleFavorite } = useFavorites()
    const quickAddButtonRef = useRef(null)
    const productImageRef = useRef(null)

    const [rating, setRating] = useState({
        average: product.average_rating || 0,
        total: product.review_count || 0,
        loaded: false,
    })
    const [quantity, setQuantity] = useState('1')
    const [variants, setVariants] = useState([])
    const [selectedColor, setSelectedColor] = useState('')
    const [selectedSize, setSelectedSize] = useState('')
    const [showVariants, setShowVariants] = useState(false)
    const [loadingVariants, setLoadingVariants] = useState(false)
    const [adding, setAdding] = useState(false)
    const [notice, setNotice] = useState('')
    const [availableVoucher, setAvailableVoucher] = useState(null)
    const [showLoginModal, setShowLoginModal] = useState(false)

    useEffect(() => {
        let active = true

        getProductReviews(product.product_id, { limit: 1 })
            .then(data => {
                if (active) {
                    setRating({
                        average: data.average_rating || 0,
                        total: data.total || 0,
                        loaded: true,
                    })
                }
            })
            .catch(() => {
                if (active) setRating(prev => ({ ...prev, loaded: true }))
            })

        return () => { active = false }
    }, [product.product_id])

    const productImages = useMemo(() => {
        const images = Array.isArray(product.images) ? [...product.images] : []
        images.sort((a, b) => Number(Boolean(b?.is_primary)) - Number(Boolean(a?.is_primary)))
        const seen = new Set()
        return images
            .map(item => item?.image_url)
            .filter(url => {
                if (!url || seen.has(url)) return false
                seen.add(url)
                return true
            })
    }, [product.images])

    const image = productImages[0]
    const [activeImageIndex, setActiveImageIndex] = useState(0)
    const [isImageHovered, setIsImageHovered] = useState(false)

    useEffect(() => {
        setActiveImageIndex(0)
        setIsImageHovered(false)
    }, [product.product_id, productImages.length])

    useEffect(() => {
        if (!isImageHovered || productImages.length < 2) return undefined

        const interval = window.setInterval(() => {
            setActiveImageIndex(current => (current + 1) % productImages.length)
        }, 3000)

        return () => window.clearInterval(interval)
    }, [isImageHovered, productImages.length])

    const hasSale = product.sale_price !== null
        && product.sale_price !== undefined
        && Number(product.sale_price) < Number(product.base_price)

    const currentPrice = hasSale ? Number(product.sale_price) : Number(product.base_price)

    const discountPercent = hasSale
        ? Math.round((1 - Number(product.sale_price) / Number(product.base_price)) * 100)
        : 0

    useEffect(() => {
        let active = true
        const userId = user?.user_id

        if (!isAuthenticated || !userId) {
            setAvailableVoucher(null)
            return () => { active = false }
        }

        async function loadVoucher() {
            try {
                let request = productVoucherCache.get(userId)
                if (!request) {
                    request = getMyVouchers().then(data =>
                        Array.isArray(data) ? data : []
                    )
                    productVoucherCache.set(userId, request)
                }

                const vouchers = await request
                if (!active) return

                const now = Date.now()
                const eligible = vouchers
                    .filter(item => {
                        const voucher = item?.voucher
                        if (item?.status !== 'available' || !voucher) return false
                        if (voucher.start_at && new Date(voucher.start_at).getTime() > now) return false
                        if (voucher.end_at && new Date(voucher.end_at).getTime() < now) return false
                        return currentPrice >= Number(voucher.min_order_amount || 0)
                    })
                    .map(item => {
                        const voucher = item.voucher
                        const value = Number(voucher.discount_value || 0)
                        let discount = voucher.discount_type === 'percent'
                            ? currentPrice * value / 100
                            : value
                        const maxDiscount = Number(
                            voucher.max_discount_amount ??
                            voucher.maximum_discount ??
                            voucher.max_discount ??
                            0
                        )
                        if (voucher.discount_type === 'percent' && maxDiscount > 0) {
                            discount = Math.min(discount, maxDiscount)
                        }
                        discount = Math.max(0, Math.min(Math.round(discount), currentPrice))
                        return { ...item, calculated_discount: discount }
                    })
                    .filter(item => item.calculated_discount > 0)
                    .sort((a, b) => b.calculated_discount - a.calculated_discount)

                setAvailableVoucher(eligible[0] || null)
            } catch {
                productVoucherCache.delete(userId)
                if (active) setAvailableVoucher(null)
            }
        }

        loadVoucher()
        return () => { active = false }
    }, [isAuthenticated, user?.user_id, currentPrice])

    const voucherDiscount = Number(availableVoucher?.calculated_discount || 0)
    const voucherPrice = Math.max(0, currentPrice - voucherDiscount)
    const voucherPercent = voucherDiscount > 0
        ? Math.round(voucherDiscount / Math.max(currentPrice, 1) * 100)
        : 0

    const colors = useMemo(
        () => [...new Set(variants.map(item => item.color).filter(Boolean))],
        [variants]
    )

    const availableSizes = useMemo(
        () => [...new Set(
            variants
                .filter(item => !selectedColor || item.color === selectedColor)
                .map(item => item.size)
                .filter(Boolean)
        )],
        [variants, selectedColor]
    )

    const selectedVariant = variants.find(item =>
        (!colors.length || item.color === selectedColor) &&
        (!availableSizes.length || item.size === selectedSize)
    )

    const maxStock = Number(selectedVariant?.stock_quantity || 0)

    function updateQuantity(value) {
        if (value === '') {
            setQuantity('')
            return
        }

        const number = Number(value)
        if (!Number.isFinite(number)) return
        const next = Math.max(1, Math.floor(number))
        setQuantity(String(maxStock > 0 ? Math.min(next, maxStock) : next))
    }

    function changeQuantity(amount) {
        const current = Number(quantity) || 1
        const next = Math.max(1, current + amount)
        setQuantity(String(maxStock > 0 ? Math.min(next, maxStock) : next))
    }

    async function addSelectedVariant(variant) {
        if (!variant?.variant_id) {
            setNotice('Không tìm thấy phân loại hợp lệ của sản phẩm.')
            return
        }

        const stock = Number(variant.stock_quantity || 0)
        if (stock <= 0) {
            setNotice('Phân loại này hiện đã hết hàng.')
            return
        }

        const amount = Math.max(1, Math.min(Number(quantity) || 1, stock))

        setAdding(true)
        setNotice('')

        try {
            await addItem(product, variant, amount)

            const buttonRect = quickAddButtonRef.current?.getBoundingClientRect()
            const imageRect = productImageRef.current?.getBoundingClientRect()
            if (buttonRect && image) {
                window.dispatchEvent(
                    new CustomEvent('foury:add-to-cart-animation', {
                        detail: {
                            image: resolveMediaUrl(image),
                            startX: imageRect?.left + (imageRect?.width || 0) / 2 || buttonRect.left + buttonRect.width / 2,
                            startY: imageRect?.top + (imageRect?.height || 0) / 2 || buttonRect.top + buttonRect.height / 2,
                            sourceRect: imageRect
                                ? { left: imageRect.left, top: imageRect.top, width: imageRect.width, height: imageRect.height }
                                : null,
                        },
                    })
                )
            }

            setNotice(`Đã thêm ${amount} sản phẩm vào giỏ hàng.`)
            setShowVariants(false)
            setQuantity('1')
        } catch (err) {
            setNotice(err.message || 'Không thể thêm sản phẩm vào giỏ hàng.')
        } finally {
            setAdding(false)
        }
    }

    async function handleQuickAdd() {
        if (!isAuthenticated) {
            setShowLoginModal(true)
            return
        }

        if (loadingVariants || adding) return

        setNotice('')
        setLoadingVariants(true)

        try {
            const response = await getProductDetail(product.product_id)
            const detail = extractProduct(response)
            const productVariants = detail?.variants || []

            if (!productVariants.length) {
                setNotice('Sản phẩm hiện chưa có phân loại hàng để thêm vào giỏ.')
                return
            }

            setVariants(productVariants)

            const firstAvailable = productVariants.find(
                item => Number(item.stock_quantity || 0) > 0
            )

            if (!firstAvailable) {
                setNotice('Sản phẩm hiện đã hết hàng.')
                return
            }

            const variantColors = [...new Set(
                productVariants.map(item => item.color).filter(Boolean)
            )]
            const variantSizes = [...new Set(
                productVariants.map(item => item.size).filter(Boolean)
            )]

            if (productVariants.length === 1) {
                await addSelectedVariant(firstAvailable)
                return
            }

            setSelectedColor(firstAvailable.color || '')
            setSelectedSize(firstAvailable.size || '')

            if (!variantColors.length && !variantSizes.length) {
                await addSelectedVariant(firstAvailable)
                return
            }

            setShowVariants(true)
        } catch (err) {
            setNotice(err.message || 'Không thể tải phân loại sản phẩm.')
        } finally {
            setLoadingVariants(false)
        }
    }

    async function confirmQuickAdd() {
        if (!isAuthenticated) {
            setShowLoginModal(true)
            return
        }

        if (!selectedVariant) {
            setNotice('Vui lòng chọn màu sắc và kích cỡ.')
            return
        }

        await addSelectedVariant(selectedVariant)
    }

    function openProduct() {
        onClick?.()
    }

    function handleLogin() {
        setShowLoginModal(false)
        onOpenAuth?.()
    }

    return (
        <>
        <article className="product-card product-card-quick">
            <div
                className="product-card-main"
                role="button"
                tabIndex={0}
                onClick={openProduct}
                onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        openProduct()
                    }
                }}
            >
                <div
                    className="product-image-wrap"
                    ref={productImageRef}
                    onMouseEnter={() => productImages.length > 1 && setIsImageHovered(true)}
                    onMouseLeave={() => {
                        setIsImageHovered(false)
                        setActiveImageIndex(0)
                    }}
                    onFocus={() => productImages.length > 1 && setIsImageHovered(true)}
                    onBlur={() => {
                        setIsImageHovered(false)
                        setActiveImageIndex(0)
                    }}
                >
                    {productImages.length ? (
                        <div
                            className="product-image-track"
                            style={{
                                width: `${productImages.length * 100}%`,
                                transform: `translate3d(-${activeImageIndex * (100 / productImages.length)}%, 0, 0)`,
                            }}
                        >
                            {productImages.map((imageUrl, index) => (
                                <div
                                    className="product-image-slide"
                                    key={`${product.product_id}-${imageUrl}`}
                                    style={{ width: `${100 / productImages.length}%` }}
                                >
                                    <img
                                        src={resolveMediaUrl(imageUrl)}
                                        alt={`${product.name} - ảnh ${index + 1}`}
                                        loading={isImageHovered || index === 0 ? 'eager' : 'lazy'}
                                        draggable="false"
                                    />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="image-placeholder">
                            <i className="fa-solid fa-shirt" />
                        </div>
                    )}

                    <button
                        type="button"
                        className={`product-card-favorite ${
                            isFavorite(product.product_id) ? 'is-favorite' : ''
                        }`}
                        data-foury-heart="true"
                        onClick={async (event) => {
                            event.stopPropagation()
                            const button = event.currentTarget
                            const wasFavorite = isFavorite(product.product_id)
                            try {
                                await toggleFavorite(product)
                                if (!isAuthenticated) return
                                triggerHeartEffect(button, wasFavorite ? 'remove' : 'add')
                            } catch (error) {
                                console.error('Không thể cập nhật sản phẩm yêu thích:', error)
                            }
                        }}
                        aria-label={
                            isFavorite(product.product_id)
                                ? 'Bỏ khỏi sản phẩm yêu thích'
                                : 'Thêm vào sản phẩm yêu thích'
                        }
                        aria-pressed={isFavorite(product.product_id)}
                    >
                        <i className={
                            isFavorite(product.product_id)
                                ? 'fa-solid fa-heart'
                                : 'fa-regular fa-heart'
                        } />
                    </button>

                    {availableVoucher && (
                        <span className="product-voucher-badge">
                            <i className="fa-solid fa-ticket" /> Voucher -{voucherPercent}%
                        </span>
                    )}
                    {!availableVoucher && hasSale && (
                        <span className="product-discount">-{discountPercent}%</span>
                    )}
                </div>

                <div className="product-info">
                    <h3 className="product-name">{product.name}</h3>

                    <div className={`product-prices${availableVoucher ? ' has-voucher-price' : ''}`}>
                        <strong>{formatPrice(availableVoucher ? voucherPrice : currentPrice)}</strong>
                        {availableVoucher ? (
                            <>
                                <del>{formatPrice(currentPrice)}</del>
                                <span className="product-sale-percent">-{voucherPercent}%</span>
                            </>
                        ) : hasSale ? (
                            <>
                                <del>{formatPrice(product.base_price)}</del>
                                <span className="product-sale-percent">-{discountPercent}%</span>
                            </>
                        ) : null}
                    </div>
                    {availableVoucher && (
                        <div className="product-voucher-applied">
                            <i className="fa-solid fa-ticket" />
                            <span>Voucher khả dụng: <strong>{availableVoucher.voucher?.code || availableVoucher.voucher?.title || 'Foury'}</strong></span>
                        </div>
                    )}

                    <div className="product-meta-row">
                        <div className="product-rating">
                            {!rating.loaded ? (
                                <span className="no-rating">Đang tải...</span>
                            ) : rating.total > 0 ? (
                                <>
                                    <i className="fa-solid fa-star" />
                                    <span>{Number(rating.average).toFixed(1)}</span>
                                    <span className="review-count">({rating.total})</span>
                                </>
                            ) : (
                                <span className="no-rating">Chưa có đánh giá</span>
                            )}
                        </div>

                        {product.location && (
                            <div className="product-location">
                                <i className="fa-solid fa-location-dot" />
                                <span>{product.location}</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="product-quick-buy" onClick={event => event.stopPropagation()}>
                <div className="product-quick-actions">
                    <div className="product-quantity-input-group">
                        <button
                            type="button"
                            aria-label="Giảm số lượng"
                            className="product-quantity-button"
                            onClick={() => changeQuantity(-1)}
                            disabled={Number(quantity) <= 1}
                        >
                            −
                        </button>

                        <input
                            type="number"
                            min="1"
                            max={maxStock || undefined}
                            value={quantity}
                            aria-label={`Số lượng ${product.name}`}
                            className="product-quantity-input"
                            onChange={event => updateQuantity(event.target.value)}
                            onBlur={() => {
                                const amount = Math.max(1, Number(quantity) || 1)
                                setQuantity(String(maxStock > 0 ? Math.min(amount, maxStock) : amount))
                            }}
                        />

                        <button
                            type="button"
                            aria-label="Tăng số lượng"
                            className="product-quantity-button"
                            onClick={() => changeQuantity(1)}
                            disabled={Boolean(maxStock && Number(quantity) >= maxStock)}
                        >
                            +
                        </button>
                    </div>

                    <button
                        type="button"
                        ref={quickAddButtonRef}
                        className="product-quick-add-button"
                        onClick={showVariants ? confirmQuickAdd : handleQuickAdd}
                        disabled={loadingVariants || adding}
                    >
                        <i className="fa-solid fa-cart-shopping" />
                        <span>
                            {loadingVariants
                                ? 'Đang tải'
                                : adding
                                    ? 'Đang thêm'
                                    : showVariants
                                        ? 'Xác nhận'
                                        : 'Thêm vào giỏ'}
                        </span>
                    </button>
                </div>

                {showVariants && (
                    <div className="product-quick-variants">
                        {colors.length > 0 && (
                            <label className="product-quick-variant-label">
                                Màu sắc
                                <select
                                    value={selectedColor}
                                    onChange={event => {
                                        const color = event.target.value
                                        const next = variants.find(item =>
                                            item.color === color &&
                                            Number(item.stock_quantity || 0) > 0
                                        )
                                        setSelectedColor(color)
                                        setSelectedSize(next?.size || '')
                                        setQuantity('1')
                                        setNotice('')
                                    }}
                                    className="product-quick-variant-select"
                                >
                                    <option value="">Chọn màu</option>
                                    {colors.map(color => (
                                        <option key={color} value={color}>{color}</option>
                                    ))}
                                </select>
                            </label>
                        )}

                        {availableSizes.length > 0 && (
                            <label className="product-quick-variant-label">
                                Kích cỡ
                                <select
                                    value={selectedSize}
                                    onChange={event => {
                                        setSelectedSize(event.target.value)
                                        setQuantity('1')
                                        setNotice('')
                                    }}
                                    className="product-quick-variant-select"
                                >
                                    <option value="">Chọn size</option>
                                    {availableSizes.map(size => (
                                        <option key={size} value={size}>{size}</option>
                                    ))}
                                </select>
                            </label>
                        )}

                        {selectedVariant && (
                            <span className="product-stock-note">
                                Còn {selectedVariant.stock_quantity} sản phẩm
                            </span>
                        )}

                        <button
                            type="button"
                            className="product-quick-cancel"
                            onClick={() => {
                                setShowVariants(false)
                                setNotice('')
                            }}
                        >
                            Hủy chọn phân loại
                        </button>
                    </div>
                )}

                {notice && (
                    <p
                        role="status"
                        className={`product-quick-notice ${notice.startsWith('Đã thêm') ? 'is-success' : 'is-error'}`}
                    >
                        {notice}
                    </p>
                )}
            </div>
        </article>
        <LoginRequiredModal
            isOpen={showLoginModal}
            onClose={() => setShowLoginModal(false)}
            onLogin={handleLogin}
            title="Đăng nhập để mua sắm"
            message="Bạn cần đăng nhập tài khoản để thêm sản phẩm vào giỏ hàng."
        />
        </>
    )
}
