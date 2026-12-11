
import { useEffect, useMemo, useState } from 'react'
import { getProductDetail } from '../../services/productService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import { useCart } from '../../contexts/CartContext.jsx'
import { useFavorites } from '../../contexts/FavoritesContext.jsx'
import { formatPrice } from '../../components/shop/ProductCard.jsx'
import ReviewList from '../../components/shop/ReviewList.jsx'
import SizeRecommender from '../../components/shop/SizeRecommender.jsx'
import { addCartItem } from '../../services/cartService.js'

function extractProduct(response) {
    return (
        response?.product ??
        response?.data?.product ??
        response?.data ??
        response
    )
}

export default function ProductDetail({ productId, onBack, onOpenCart }) {
    const [product, setProduct] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [selectedColor, setSelectedColor] = useState('')
    const [selectedSize, setSelectedSize] = useState('')
    const [quantity, setQuantity] = useState(1)
    const [notice, setNotice] = useState('')
    const [activeImage, setActiveImage] = useState(0)

    const { addItem } = useCart()
    const { isFavorite, toggleFavorite } = useFavorites()

    useEffect(() => {
        let active = true

        async function loadProduct() {
            setLoading(true)
            setError('')
            setProduct(null)
            setNotice('')
            setActiveImage(0)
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
        () => [
            ...new Set(
                variants
                    .filter((item) => !selectedColor || item.color === selectedColor)
                    .map((item) => item.size)
                    .filter(Boolean)
            ),
        ],
        [variants, selectedColor]
    )

    const variant = variants.find(
        (item) =>
            item.color === selectedColor &&
            item.size === selectedSize
    )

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

        if (variant.stock_quantity <= 0) {
            setNotice('Sản phẩm hiện đã hết hàng.')
            return
        }

        if (variant.stock_quantity < quantity) {
            setNotice('Số lượng vượt quá tồn kho.')
            return
        }

        try {
            await addItem(product, variant, quantity)
            setNotice('Đã thêm sản phẩm vào giỏ hàng.')
        } catch (err) {
            setNotice(err.message || 'Không thể thêm sản phẩm vào giỏ hàng.')
        }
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

    const primaryImage =
        imageList[activeImage]?.image_url ||
        imageList[0]?.image_url ||
        product.image_url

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
                            <img src={resolveMediaUrl(primaryImage)} alt={product.name} />
                        ) : (
                            <div className="image-placeholder">
                                <i className="fa-solid fa-shirt" />
                            </div>
                        )}
                    </div>

                    {imageList.length > 1 && (
                        <div className="detail-thumbnails">
                            {imageList.map((image, index) => (
                                <button
                                    className={activeImage === index ? 'selected' : ''}
                                    key={image.image_id ?? image.id ?? index}
                                    onClick={() => setActiveImage(index)}
                                >
                                    <img
                                        src={resolveMediaUrl(image.image_url)}
                                        alt={`${product.name} ${index + 1}`}
                                    />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <section className="detail-info">
                    <p className="section-eyebrow">SOLÉA COLLECTION</p>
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
                            'Một thiết kế tinh tế từ Soléa, dễ dàng kết hợp trong nhiều hoàn cảnh.'}
                    </p>
                    <p className="detail-material">
                        Chất liệu: {product.material || 'Backend/Database chưa cung cấp thuộc tính chất liệu.'}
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
                        <div className="quantity-control">
                            <button
                                onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                            >
                                −
                            </button>

                            <span>{quantity}</span>

                            <button
                                onClick={() =>
                                    setQuantity((value) =>
                                        Math.min(variant?.stock_quantity || 99, value + 1)
                                    )
                                }
                            >
                                +
                            </button>
                        </div>

                        <button
                            className="primary-button add-cart-button"
                            disabled={
                                variants.length > 0 &&
                                (!variant || variant.stock_quantity <= 0)
                            }
                            onClick={addToCart}
                        >
                            Thêm vào giỏ hàng
                            <i className="fa-solid fa-bag-shopping" />
                        </button>

                        <button
                            type="button"
                            className="secondary-button favorite-toggle"
                            onClick={() => toggleFavorite(product)}
                            aria-pressed={isFavorite(product.product_id)}
                        >
                            <i className={isFavorite(product.product_id) ? 'fa-solid fa-heart' : 'fa-regular fa-heart'} />
                            {isFavorite(product.product_id) ? ' Đã yêu thích' : ' Yêu thích'}
                        </button>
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
                            <i className="fa-solid fa-heart" /> Chọn lựa cùng Soléa
                        </p>
                    </div>
                </section>
            </div>

            <ReviewList productId={productId} />
        </main>
    )
}
