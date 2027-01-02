import { useEffect, useRef, useState } from 'react'
import { useFavorites } from '../../hooks/useFavorites.js'
import { useCart } from '../../hooks/useCart.js'
import { getProductDetail } from '../../services/productService.js'
import '../../styles/Favorites.css'

const ITEMS_PER_PAGE = 5

const formatPrice = (price) =>
    new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
    }).format(Number(price) || 0)

export default function Favorites({ onSelectProduct }) {
    const { items, removeFavorite } = useFavorites()
    const { addItem } = useCart()
    const [removingId, setRemovingId] = useState(null)
    const [selectedIds, setSelectedIds] = useState(() => new Set())
    const [busyId, setBusyId] = useState(null)
    const [bulkBusy, setBulkBusy] = useState(false)
    const [notice, setNotice] = useState('')
    const [page, setPage] = useState(1)
    const noticeTimerRef = useRef(null)

    const totalPages = Math.max(1, Math.ceil(items.length / ITEMS_PER_PAGE))
    const startIndex = (page - 1) * ITEMS_PER_PAGE
    const pageItems = items.slice(startIndex, startIndex + ITEMS_PER_PAGE)

    useEffect(() => {
        return () => {
            if (noticeTimerRef.current) {
                window.clearTimeout(noticeTimerRef.current)
            }
        }
    }, [])

    useEffect(() => {
        setPage((current) => Math.min(current, totalPages))
    }, [totalPages])

    function showNotice(message) {
        setNotice(message)

        if (noticeTimerRef.current) {
            window.clearTimeout(noticeTimerRef.current)
        }

        noticeTimerRef.current = window.setTimeout(() => {
            setNotice('')
            noticeTimerRef.current = null
        }, 3000)
    }

    const allSelected =
        pageItems.length > 0 &&
        pageItems.every((product) => selectedIds.has(product.product_id))

    function toggleSelected(productId) {
        setSelectedIds((current) => {
            const next = new Set(current)
            if (next.has(productId)) next.delete(productId)
            else next.add(productId)
            return next
        })
    }

    function toggleSelectAll() {
        setSelectedIds((current) => {
            const next = new Set(current)
            if (allSelected) {
                pageItems.forEach((product) => next.delete(product.product_id))
            } else {
                pageItems.forEach((product) => next.add(product.product_id))
            }
            return next
        })
    }

    function changePage(nextPage) {
        setPage(Math.max(1, Math.min(totalPages, nextPage)))
        window.scrollTo({
            top: 0,
            behavior: 'smooth',
        })
    }

    function triggerFlyToCartAnimation(product, detail) {
        const button = document.querySelector(
            `[data-favorite-add="${product.product_id}"]`
        )
        const imageElement = document.querySelector(
            `[data-favorite-image="${product.product_id}"]`
        )
        const buttonRect = button?.getBoundingClientRect()
        const imageRect = imageElement?.getBoundingClientRect()
        const sourceRect = imageRect
            ? {
                  left: imageRect.left,
                  top: imageRect.top,
                  width: imageRect.width,
                  height: imageRect.height,
              }
            : null
        const image =
            detail?.images?.find((item) => item.is_primary)?.image_url ||
            detail?.images?.[0]?.image_url ||
            product.images?.find((item) => item.is_primary)?.image_url ||
            product.images?.[0]?.image_url ||
            product.image_url

        if ((imageRect || buttonRect) && image) {
            window.dispatchEvent(
                new CustomEvent('foury:add-to-cart-animation', {
                    detail: {
                        image,
                        startX: imageRect
                            ? imageRect.left + imageRect.width / 2
                            : buttonRect.left + buttonRect.width / 2,
                        startY: imageRect
                            ? imageRect.top + imageRect.height / 2
                            : buttonRect.top + buttonRect.height / 2,
                        sourceRect,
                    },
                })
            )
        }
    }

    async function addFavoriteToCart(product) {
        if (busyId !== null) return

        setBusyId(product.product_id)
        setNotice('')

        try {
            const response = await getProductDetail(product.product_id)
            const detail =
                response?.product ??
                response?.data?.product ??
                response?.data ??
                response
            const variants = Array.isArray(detail?.variants)
                ? detail.variants
                : []
            const variant = variants.find(
                (item) => Number(item.stock_quantity || 0) > 0
            )

            if (!variant) {
                showNotice(`"${product.name}" hiện đã hết hàng.`)
                return
            }

            await addItem(detail || product, variant, 1)
            triggerFlyToCartAnimation(product, detail)
            showNotice(`Đã thêm "${product.name}" vào giỏ hàng.`)
        } catch (error) {
            showNotice(error.message || 'Không thể thêm sản phẩm vào giỏ hàng.')
        } finally {
            setBusyId(null)
        }
    }

    async function addSelectedToCart() {
        const selected = items.filter((product) =>
            selectedIds.has(product.product_id)
        )
        if (!selected.length || bulkBusy) return

        setBulkBusy(true)
        setNotice('')

        let added = 0
        let skipped = 0

        for (const product of selected) {
            try {
                const response = await getProductDetail(product.product_id)
                const detail =
                    response?.product ??
                    response?.data?.product ??
                    response?.data ??
                    response
                const variants = Array.isArray(detail?.variants)
                    ? detail.variants
                    : []
                const variant = variants.find(
                    (item) => Number(item.stock_quantity || 0) > 0
                )

                if (!variant) {
                    skipped += 1
                    continue
                }

                await addItem(detail || product, variant, 1)
                triggerFlyToCartAnimation(product, detail)
                added += 1
            } catch {
                skipped += 1
            }
        }

        showNotice(
            skipped
                ? `Đã thêm ${added} sản phẩm, ${skipped} sản phẩm không đủ điều kiện.`
                : `Đã thêm ${added} sản phẩm vào giỏ hàng.`
        )
        setBulkBusy(false)
    }

    function removeSelected() {
        if (!selectedIds.size) return
        selectedIds.forEach((productId) => removeFavorite(productId))
        setSelectedIds(new Set())
        showNotice('Đã xóa các sản phẩm đã chọn khỏi danh sách yêu thích.')
    }

    const handleRemove = (productId) => {
        if (removingId !== null) return
        setRemovingId(productId)
    }

    const handleHeartAnimationEnd = (event, productId) => {
        if (event.animationName !== 'heartRemove') return

        removeFavorite(productId)
        setRemovingId(null)
    }

    return (
        <main className="page-container favorites-page">
            <div className="store-title favorites-title">
                <p className="section-eyebrow">MY FOURY</p>
                <h1>
                    Tủ đồ yêu thích <span className="title-heart">♡</span>
                </h1>
                <p>Lưu giữ những món đồ bạn yêu để dễ dàng mua sắm sau này.</p>
                <div className="favorites-decoration">
                    <span></span>
                    <span className="favorites-bow">୨୧</span>
                    <span></span>
                </div>
            </div>

            {items.length === 0 ? (
                <div className="empty-state favorites-empty">
                    <span className="empty-heart">♡</span>
                    <h2>Chưa có sản phẩm yêu thích</h2>
                    <p>
                        Bấm vào biểu tượng trái tim trên sản phẩm để lưu lại
                        những món đồ bạn yêu thích nhé.
                    </p>
                </div>
            ) : (
                <>
                    <div className="favorites-bulk-toolbar">
                        <label className="favorites-select-all">
                            <input
                                type="checkbox"
                                checked={allSelected}
                                onChange={toggleSelectAll}
                            />
                            <span>Chọn tất cả trang này</span>
                        </label>

                        <span className="favorites-selected-count">
                            Đã chọn {selectedIds.size}/{items.length}
                        </span>

                        <div className="favorites-bulk-actions">
                            <button
                                type="button"
                                className="primary-button"
                                disabled={!selectedIds.size || bulkBusy}
                                onClick={addSelectedToCart}
                            >
                                <i className="fa-solid fa-cart-plus" />
                                {bulkBusy
                                    ? 'Đang thêm...'
                                    : 'Thêm đã chọn vào giỏ'}
                            </button>
                            <button
                                type="button"
                                className="favorites-bulk-remove"
                                disabled={!selectedIds.size}
                                onClick={removeSelected}
                            >
                                <i className="fa-regular fa-trash-can" />
                                Xóa đã chọn
                            </button>
                        </div>
                    </div>

                    {notice && <p className="favorites-notice">{notice}</p>}

                    <div className="product-grid favorites-grid">
                        {pageItems.map((product) => {
                            const image =
                                product.images?.find((item) => item.is_primary)
                                    ?.image_url ||
                                product.images?.[0]?.image_url ||
                                product.image_url ||
                                ''

                            const price =
                                product.sale_price ??
                                product.base_price ??
                                product.price ??
                                0

                            const isRemoving = removingId === product.product_id

                            return (
                                <article
                                    className={`product-card favorites-card ${
                                        isRemoving ? 'is-removing' : ''
                                    }`}
                                    key={product.product_id}
                                >
                                    <label className="favorites-card-select">
                                        <input
                                            type="checkbox"
                                            checked={selectedIds.has(
                                                product.product_id
                                            )}
                                            onChange={() =>
                                                toggleSelected(
                                                    product.product_id
                                                )
                                            }
                                        />
                                        <span>Chọn</span>
                                    </label>

                                    <div className="favorites-image-wrap">
                                        <button
                                            type="button"
                                            className="favorites-image-link"
                                            onClick={() =>
                                                onSelectProduct?.(
                                                    product.product_id
                                                )
                                            }
                                            aria-label={`Xem ${product.name}`}
                                        >
                                            {image ? (
                                                <img
                                                    src={image}
                                                    alt={product.name}
                                                    data-favorite-image={
                                                        product.product_id
                                                    }
                                                />
                                            ) : (
                                                <div className="product-card-placeholder">
                                                    S
                                                </div>
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            className={`favorite-heart ${
                                                isRemoving ? 'is-removing' : ''
                                            }`}
                                            onClick={() =>
                                                handleRemove(product.product_id)
                                            }
                                            disabled={
                                                removingId !== null &&
                                                !isRemoving
                                            }
                                            aria-label="Bỏ sản phẩm khỏi yêu thích"
                                            title="Bỏ yêu thích"
                                        >
                                            <span
                                                className="favorite-heart-icon"
                                                onAnimationEnd={(event) =>
                                                    handleHeartAnimationEnd(
                                                        event,
                                                        product.product_id
                                                    )
                                                }
                                            >
                                                ♥
                                            </span>
                                        </button>
                                    </div>

                                    <div className="favorites-card-info">
                                        <button
                                            type="button"
                                            className="favorites-product-name"
                                            onClick={() =>
                                                onSelectProduct?.(
                                                    product.product_id
                                                )
                                            }
                                        >
                                            {product.name}
                                        </button>

                                        <span className="favorites-product-price">
                                            {formatPrice(price)}
                                        </span>

                                        <button
                                            type="button"
                                            className="favorites-add-cart"
                                            data-favorite-add={
                                                product.product_id
                                            }
                                            disabled={
                                                busyId === product.product_id
                                            }
                                            onClick={() =>
                                                addFavoriteToCart(product)
                                            }
                                        >
                                            <i className="fa-solid fa-cart-plus" />
                                            {busyId === product.product_id
                                                ? 'Đang thêm...'
                                                : 'Thêm vào giỏ'}
                                        </button>
                                    </div>
                                </article>
                            )
                        })}
                    </div>

                    {totalPages > 1 && (
                        <nav
                            className="favorites-pagination"
                            aria-label="Phân trang sản phẩm yêu thích"
                        >
                            <button
                                type="button"
                                className="favorites-page-button"
                                disabled={page === 1}
                                onClick={() => changePage(page - 1)}
                            >
                                <i className="fa-solid fa-chevron-left" /> Trang
                                trước
                            </button>

                            <button
                                type="button"
                                className="favorites-page-button"
                                disabled={page === totalPages}
                                onClick={() => changePage(page + 1)}
                            >
                                Trang sau{' '}
                                <i className="fa-solid fa-chevron-right" />
                            </button>
                        </nav>
                    )}
                </>
            )}
        </main>
    )
}