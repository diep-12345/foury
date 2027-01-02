
import { useEffect, useMemo, useRef, useState } from 'react'
import { getProductDetail } from '../../services/productService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import { useCart } from '../../hooks/useCart.js'
import { useFavorites } from '../../hooks/useFavorites.js'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { formatPrice } from '../../components/shop/ProductCard.jsx'
import ReviewList from '../../components/shop/ReviewList.jsx'
import SizeRecommender from '../../components/shop/SizeRecommender.jsx'
import { sortSizes } from '../../utils/sortSizes.js'
import { triggerHeartEffect } from '../../utils/heartEffects.js'

function extractProduct(response) {
    return (
        response?.product ??
        response?.data?.product ??
        response?.data ??
        response
    )
}

export default function ProductDetail({ productId, reviewOrderItemId, onBack, onOpenCart, onBuyNow }) {
    const [product, setProduct] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [selectedColor, setSelectedColor] = useState('')
    const [selectedSize, setSelectedSize] = useState('')
    const [quantity, setQuantity] = useState(1)
    const [notice, setNotice] = useState('')
    const [activeImage, setActiveImage] = useState(0)
    const [thumbnailStart, setThumbnailStart] = useState(0)

    const THUMBNAILS_PER_PAGE = 5

    const addCartButtonRef = useRef(null)
    const productImageRef = useRef(null)

    const { addItem } = useCart()
    const { isAuthenticated } = useAuth()
    const { isFavorite, toggleFavorite } = useFavorites()

    useEffect(() => {
        let active = true

        async function loadProduct() {
            setLoading(true)
            setError('')
            setProduct(null)
            setNotice('')
            setActiveImage(0)
            setThumbnailStart(0)
            setQuantity(1)

            try {
                const response = await getProductDetail(productId)
                const result = extractProduct(response)

                if (!result || !active) return

                setProduct(result)

                const variants = result.variants || []
                const first = variants[0]

                setSelectedColor(first?.color || '')
                setSelectedSize(first?.size || '')
            } catch (err) {
                if (active) {
                    setError(err.message || 'Không thể tải thông tin sản phẩm.')
                }
            } finally {
                if (active) setLoading(false)
            }
        }

        if (productId) {
            loadProduct()
        } else {
            setError('Không tìm thấy mã sản phẩm.')
            setLoading(false)
        }

        return () => {
            active = false
        }
    }, [productId])

    const variants = product?.variants || []
    const imageList = product?.images || []

    const colors = useMemo(
        () => [...new Set(variants.map((item) => item.color).filter(Boolean))],
        [variants]
    )

    const sizes = useMemo(
        () => sortSizes(
            new Set(
                variants
                    .filter((item) => !selectedColor || item.color === selectedColor)
                    .map((item) => item.size)
                    .filter(Boolean)
            )
        ),
        [variants, selectedColor]
    )

    const variant = variants.find(
        (item) =>
            item.color === selectedColor &&
            item.size === selectedSize
    )

    const primaryImage =
        imageList[activeImage]?.image_url ||
        imageList[0]?.image_url ||
        product?.image_url

    function chooseColor(color) {
        setSelectedColor(color)

        const next = variants.find((item) => item.color === color)

        setSelectedSize(next?.size || '')
        setQuantity(1)
        setNotice('')
    }

    async function addToCart() {
        if (!variant) {
            setNotice('Sản phẩm chưa có phân loại hàng hợp lệ để thêm vào giỏ.')
            return
        }

        if (quantity === '' || !Number.isInteger(Number(quantity)) || Number(quantity) < 1) {
            setQuantity(1)
            setNotice('Số lượng phải là số nguyên lớn hơn 0.')
            return
        }

        const requestedQuantity = Number(quantity)

        if (variant.stock_quantity <= 0) {
            setNotice('Sản phẩm hiện đã hết hàng.')
            return
        }

        if (variant.stock_quantity < requestedQuantity) {
            setQuantity(variant.stock_quantity)
            setNotice(`Số lượng vượt quá tồn kho. Đã điều chỉnh về ${variant.stock_quantity} sản phẩm.`)
            return
        }

        try {
            await addItem(product, variant, requestedQuantity)

            const buttonRect = addCartButtonRef.current?.getBoundingClientRect()
            const imageRect = productImageRef.current?.getBoundingClientRect()
            const imageUrl = primaryImage
                ? resolveMediaUrl(primaryImage)
                : ''

            if (buttonRect && imageUrl) {
                window.dispatchEvent(
                    new CustomEvent('foury:add-to-cart-animation', {
                        detail: {
                            image: imageUrl,
                            startX: imageRect?.left + (imageRect?.width || 0) / 2 || buttonRect.left + buttonRect.width / 2,
                            startY: imageRect?.top + (imageRect?.height || 0) / 2 || buttonRect.top + buttonRect.height / 2,
                            sourceRect: imageRect
                                ? {
                                    left: imageRect.left,
                                    top: imageRect.top,
                                    width: imageRect.width,
                                    height: imageRect.height
                                }
                                : null,
                        },
                    })
                )
            }

            setNotice('Đã thêm sản phẩm vào giỏ hàng.')
        } catch (err) {
            setNotice(err.message || 'Không thể thêm sản phẩm vào giỏ hàng.')
        }
    }

    function buyNow() {
        if (!variant) {
            setNotice('Vui lòng chọn phân loại sản phẩm.')
            return
        }

        const amount = Number(quantity)
        if (!Number.isInteger(amount) || amount < 1) {
            setQuantity(1)
            setNotice('Số lượng phải là số nguyên lớn hơn 0.')
            return
        }

        if (Number(variant.stock_quantity || 0) < amount) {
            setQuantity(Number(variant.stock_quantity || 0))
            setNotice(`Số lượng vượt quá tồn kho. Chỉ còn ${variant.stock_quantity} sản phẩm.`)
            return
        }

        onBuyNow?.([{
            id: null,
            variant_id: Number(variant.variant_id),
            product_id: Number(product.product_id),
            name: product.name,
            color: variant.color,
            size: variant.size,
            quantity: amount,
            price: Number(displayPrice || basePrice || 0),
            image: primaryImage || '',
        }])
    }

    if (loading) {
        return (
            <main className="page-container">
                <p className="loading-text">Đang tải chi tiết sản phẩm...</p>
            </main>
        )
    }

    if (error || !product) {
        return (
            <main className="page-container">
                <p className="form-error">
                    {error || 'Không tìm thấy sản phẩm.'}
                </p>

                <button className="secondary-button" onClick={onBack}>
                    Quay lại cửa hàng
                </button>
            </main>
        )
    }

    const basePrice = product.base_price
    const salePrice = product.sale_price
    const displayPrice = salePrice ?? basePrice

    return (
        <main className="page-container detail-page">
            <button className="back-link" onClick={onBack}>
                <i className="fa-solid fa-arrow-left" /> Quay lại cửa hàng
            </button>

            <div className="detail-layout">
                <div className="detail-gallery">
                    <div className="detail-main-image">
                        {primaryImage ? (
                            <img
                                ref={productImageRef}
                                src={resolveMediaUrl(primaryImage)}
                                alt={product.name}
                            />
                        ) : (
                            <div className="image-placeholder">
                                <i className="fa-solid fa-shirt" />
                            </div>
                        )}
                    </div>

                    {imageList.length > 1 && (
                        <div className="detail-thumbnail-carousel">
                            <button
                                type="button"
                                className="thumbnail-arrow"
                                disabled={thumbnailStart === 0}
                                onClick={() => {
                                    setThumbnailStart((previous) =>
                                        Math.max(0, previous - THUMBNAILS_PER_PAGE)
                                    )
                                }}
                                aria-label="Xem ảnh trước"
                            >
                                <i className="fa-solid fa-chevron-left" />
                            </button>

                            <div className="detail-thumbnails">
                                {imageList
                                    .slice(
                                        thumbnailStart,
                                        thumbnailStart + THUMBNAILS_PER_PAGE
                                    )
                                    .map((image, index) => {
                                        const actualIndex = thumbnailStart + index

                                        return (
                                            <button
                                                type="button"
                                                className={
                                                    activeImage === actualIndex
                                                        ? 'selected'
                                                        : ''
                                                }
                                                key={image.image_id ?? image.id ?? actualIndex}
                                                onClick={() => setActiveImage(actualIndex)}
                                            >
                                                <img
                                                    src={resolveMediaUrl(image.image_url)}
                                                    alt={`${product.name} ${actualIndex + 1}`}
                                                />
                                            </button>
                                        )
                                    })}
                            </div>

                            <button
                                type="button"
                                className="thumbnail-arrow"
                                disabled={
                                    thumbnailStart + THUMBNAILS_PER_PAGE >= imageList.length
                                }
                                onClick={() => {
                                    setThumbnailStart((previous) =>
                                        Math.min(
                                            previous + THUMBNAILS_PER_PAGE,
                                            Math.floor(
                                                (imageList.length - 1) / THUMBNAILS_PER_PAGE
                                            ) * THUMBNAILS_PER_PAGE
                                        )
                                    )
                                }}
                                aria-label="Xem ảnh tiếp theo"
                            >
                                <i className="fa-solid fa-chevron-right" />
                            </button>
                        </div>
                    )}

                    {imageList.length > THUMBNAILS_PER_PAGE && (
                        <div className="detail-thumbnail-dots">
                            {Array.from({
                                length: Math.ceil(
                                    imageList.length / THUMBNAILS_PER_PAGE
                                ),
                            }).map((_, index) => (
                                <button
                                    type="button"
                                    key={index}
                                    className={
                                        Math.floor(
                                            thumbnailStart / THUMBNAILS_PER_PAGE
                                        ) === index
                                            ? 'active'
                                            : ''
                                    }
                                    onClick={() =>
                                        setThumbnailStart(
                                            index * THUMBNAILS_PER_PAGE
                                        )
                                    }
                                    aria-label={`Nhóm ảnh ${index + 1}`}
                                />
                            ))}
                        </div>
                    )}
                </div>

                <section className="detail-info">
                    <p className="section-eyebrow">FOURY COLLECTION</p>
                    <h1>{product.name}</h1>

                    <div className="detail-price">
                        {formatPrice(displayPrice)}

                        {salePrice != null &&
                            basePrice != null &&
                            Number(salePrice) < Number(basePrice) && (
                                <del>{formatPrice(basePrice)}</del>
                            )}
                    </div>

                    <p className="detail-description">
                        {product.description ||
                            'Một thiết kế tinh tế từ Foury, dễ dàng kết hợp trong nhiều hoàn cảnh.'}
                    </p>

                    {colors.length > 0 && (
                        <div className="option-group">
                            <div className="option-label">
                                Màu sắc <strong>{selectedColor}</strong>
                            </div>

                            <div className="option-buttons">
                                {colors.map((color) => (
                                    <button
                                        key={color}
                                        className={
                                            selectedColor === color ? 'option-selected' : ''
                                        }
                                        onClick={() => chooseColor(color)}
                                    >
                                        {color}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {sizes.length > 0 && (
                        <div className="option-group">
                            <div className="option-label">
                                Kích thước <strong>{selectedSize}</strong>
                            </div>

                            <div className="option-buttons">
                                {sizes.map((size) => (
                                    <button
                                        key={size}
                                        className={
                                            selectedSize === size ? 'option-selected' : ''
                                        }
                                        onClick={() => {
                                            setSelectedSize(size)
                                            setQuantity(1)
                                            setNotice('')
                                        }}
                                    >
                                        {size}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {sizes.length > 0 && (
                        <SizeRecommender
                            productId={productId}
                            onPick={(size) => {
                                if (sizes.includes(size)) {
                                    setSelectedSize(size)
                                    setQuantity(1)
                                }
                            }}
                        />
                    )}

                    {variants.length > 0 && variant && (
                        <p className="stock-note">
                            {variant.stock_quantity > 0
                                ? `Còn ${variant.stock_quantity} sản phẩm`
                                : 'Tạm hết hàng'}
                        </p>
                    )}

                    <div className="detail-buy-row">
                        <div className="detail-buy-meta">
                            <div className="quantity-control">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setQuantity((value) => Math.max(1, value - 1))
                                    }
                                    disabled={quantity <= 1}
                                >
                                    −
                                </button>

                                <input
                                    type="number"
                                    min="1"
                                    max={variant?.stock_quantity || undefined}
                                    value={quantity}
                                    aria-label="Số lượng sản phẩm"
                                    onChange={(event) => {
                                        const rawValue = event.target.value

                                        if (rawValue === '') {
                                            setQuantity('')
                                            setNotice('')
                                            return
                                        }

                                        const nextValue = Number(rawValue)
                                        if (!Number.isInteger(nextValue) || nextValue < 1) {
                                            setQuantity(1)
                                            setNotice('Số lượng phải là số nguyên lớn hơn 0.')
                                            return
                                        }

                                        const stock = Number(variant?.stock_quantity || 0)
                                        if (stock > 0 && nextValue > stock) {
                                            setQuantity(nextValue)
                                            setNotice(`Số lượng vượt quá tồn kho. Chỉ còn ${stock} sản phẩm.`)
                                            return
                                        }

                                        setQuantity(nextValue)
                                        setNotice('')
                                    }}
                                    onBlur={() => {
                                        if (quantity === '' || Number(quantity) < 1) {
                                            setQuantity(1)
                                            setNotice('')
                                            return
                                        }

                                        const stock = Number(variant?.stock_quantity || 0)
                                        if (stock > 0 && Number(quantity) > stock) {
                                            setQuantity(stock)
                                            setNotice(`Đã điều chỉnh số lượng về tồn kho còn lại: ${stock}.`)
                                        }
                                    }}
                                />

                                <button
                                    type="button"
                                    onClick={() =>
                                        setQuantity((value) =>
                                            Math.min(variant?.stock_quantity || 99, value + 1)
                                        )
                                    }
                                    disabled={!variant || Number(quantity) >= variant.stock_quantity}
                                >
                                    +
                                </button>
                            </div>

                            <button
                                type="button"
                                className="secondary-button favorite-toggle"
                                data-foury-heart="true"
                                onClick={async (event) => {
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
                                aria-pressed={isFavorite(product.product_id)}
                            >
                                <i
                                    className={
                                        isFavorite(product.product_id)
                                            ? 'fa-solid fa-heart'
                                            : 'fa-regular fa-heart'
                                    }
                                />
                                {isFavorite(product.product_id)
                                    ? ' Đã yêu thích'
                                    : ' Yêu thích'}
                            </button>
                        </div>

                        <div className="detail-buy-actions">
                            <button
                                type="button"
                                className="primary-button buy-now-button"
                                disabled={
                                    variants.length > 0 &&
                                    (!variant || Number(variant.stock_quantity) <= 0)
                                }
                                onClick={buyNow}
                            >
                                Mua ngay
                                <i className="fa-solid fa-bolt" />
                            </button>

                            <button
                                ref={addCartButtonRef}
                                type="button"
                                className="secondary-button add-cart-button"
                                disabled={
                                    variants.length > 0 &&
                                    (!variant || variant.stock_quantity <= 0)
                                }
                                onClick={addToCart}
                            >
                                Thêm vào giỏ hàng
                                <i className="fa-solid fa-bag-shopping" />
                            </button>
                        </div>
                    </div>

                    {notice && (
                        <p className="form-success">
                            {notice}

                            {notice.includes('Đã thêm') && (
                                <button className="text-button" onClick={onOpenCart}>
                                    Xem giỏ hàng
                                </button>
                            )}
                        </p>
                    )}

                    <div className="detail-perks">
                        <p>
                            <i className="fa-solid fa-box" /> Đóng gói cẩn thận
                        </p>
                        <p>
                            <i className="fa-solid fa-heart" /> Chọn lựa cùng Foury
                        </p>
                    </div>
                </section>
            </div>

            <ReviewList productId={productId} productName={product?.name} productImage={primaryImage ? resolveMediaUrl(primaryImage) : ""} initialOrderItemId={reviewOrderItemId} />
        </main>
    )
}
