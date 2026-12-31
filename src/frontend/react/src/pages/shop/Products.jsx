
import { useEffect, useState } from 'react'
import { getCategories } from '../../services/categoryService.js'
import { getProducts } from '../../services/productService.js'
import ProductCard from '../../components/shop/ProductCard.jsx'
import Loading from '../../components/common/Loading.jsx'
import '../../styles/Store.css'

function formatPriceInput(value) {
    const digits = String(value ?? '').replace(/\D/g, '')
    return digits ? Number(digits).toLocaleString('vi-VN') : ''
}

function parsePriceInput(value) {
    const digits = String(value ?? '').replace(/\D/g, '')
    return digits === '' ? '' : Number(digits)
}

function extractProducts(response) {
    if (Array.isArray(response)) {
        return {
            items: response,
            total: response.length,
        }
    }

    const items =
        response?.items ??
        response?.products ??
        response?.data?.items ??
        response?.data?.products ??
        (Array.isArray(response?.data) ? response.data : [])

    return {
        items: Array.isArray(items) ? items : [],
        total: Number(
            response?.total ??
            response?.total_items ??
            response?.data?.total ??
            response?.data?.total_items ??
            items.length
        ),
    }
}

function extractCategories(response) {
    if (Array.isArray(response)) return response
    if (Array.isArray(response?.categories)) return response.categories
    if (Array.isArray(response?.items)) return response.items
    if (Array.isArray(response?.data)) return response.data
    return []
}

const initialFilterValues = {
    keyword: '',
    category_id: '',
    sort: 'newest',
    min_price: '',
    max_price: '',
    page: 1,
    limit: 12,
}

function normalizeInitialFilters(filters = {}) {
    return {
        ...initialFilterValues,
        keyword: filters.keyword || '',
        category_id: filters.category_id || '',
        sort: filters.sort || 'newest',
        min_price: filters.min_price ?? '',
        max_price: filters.max_price ?? '',
    }
}

export default function Store({ onSelectProduct, onOpenAuth, initialFilters = {} }) {
    const [categories, setCategories] = useState([])
    const [draftFilters, setDraftFilters] = useState(() => normalizeInitialFilters(initialFilters))
    const [appliedFilters, setAppliedFilters] = useState(() => normalizeInitialFilters(initialFilters))
    const [data, setData] = useState({
        items: [],
        total: 0,
    })
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [pageInput, setPageInput] = useState('1')

    useEffect(() => {
        setPageInput(String(appliedFilters.page))
    }, [appliedFilters.page])

    useEffect(() => {
        let active = true

        async function loadCategories() {
            try {
                const result = await getCategories()
                if (active) setCategories(extractCategories(result))
            } catch (err) {
                console.error('Không thể tải danh mục:', err)
            }
        }

        loadCategories()

        return () => {
            active = false
        }
    }, [])

    useEffect(() => {
        let active = true

        async function loadProducts() {
            setLoading(true)
            setError('')

            try {
                const result = await getProducts(appliedFilters)
                if (active) setData(extractProducts(result))
            } catch (err) {
                if (active) {
                    setError(err.message || 'Không thể tải danh sách sản phẩm.')
                    setData({ items: [], total: 0 })
                }
            } finally {
                if (active) setLoading(false)
            }
        }

        loadProducts()

        return () => {
            active = false
        }
    }, [appliedFilters])

    function updateDraft(key, value) {
        setDraftFilters(current => ({
            ...current,
            [key]: value,
        }))
    }

    function applyFilters() {
        const minValue = parsePriceInput(draftFilters.min_price)
        const maxValue = parsePriceInput(draftFilters.max_price)
        const minPrice = minValue === '' ? null : minValue
        const maxPrice = maxValue === '' ? null : maxValue

        if (minPrice !== null && (!Number.isFinite(minPrice) || minPrice < 0)) {
            setError('Giá thấp nhất không hợp lệ.')
            return
        }

        if (maxPrice !== null && (!Number.isFinite(maxPrice) || maxPrice < 0)) {
            setError('Giá cao nhất không hợp lệ.')
            return
        }

        if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
            setError('Giá từ không được lớn hơn giá đến.')
            return
        }

        setError('')
        setAppliedFilters({
            ...draftFilters,
            min_price: minValue,
            max_price: maxValue,
            page: 1,
            limit: initialFilterValues.limit,
        })
    }

    function resetFilters() {
        const reset = { ...initialFilterValues }
        setDraftFilters(reset)
        setAppliedFilters(reset)
    }

    function changePage(nextPage) {
        setAppliedFilters(current => ({
            ...current,
            page: nextPage,
        }))
        setDraftFilters(current => ({
            ...current,
            page: nextPage,
        }))
    }

    const totalPages = Math.max(
        1,
        Math.ceil(data.total / appliedFilters.limit)
    )

    function handleSearchKeyDown(event) {
        if (event.key === 'Enter') {
            event.preventDefault()
            applyFilters()
        }
    }

    return (
        <main className="page-container store-page">
            <header className="store-hero">
                <p className="section-eyebrow">DISCOVER YOUR STYLE</p>
                <h1>Cửa hàng Foury</h1>
                <div className="store-hero-divider">
                    <span />
                    <i className="fa-solid fa-star-of-life" />
                    <span />
                </div>
                <p>Tìm thiết kế phù hợp với phong cách và nhịp sống của bạn.</p>
            </header>

            <section className="store-toolbar" aria-label="Tìm kiếm và lọc sản phẩm">
                <div className="store-toolbar-left">
                    <label className="store-select-wrap">
                        <i className="fa-solid fa-border-all" />
                        <select
                            aria-label="Danh mục sản phẩm"
                            value={draftFilters.category_id}
                            onChange={event => {
                                const categoryId = event.target.value

                                setDraftFilters(current => ({
                                    ...current,
                                    category_id: categoryId,
                                    page: 1,
                                }))

                                setAppliedFilters(current => ({
                                    ...current,
                                    category_id: categoryId,
                                    page: 1,
                                    limit: initialFilterValues.limit,
                                }))
                            }}
                        >
                            <option value="">Tất cả danh mục</option>

                            {categories.map(category => (
                                <option
                                    key={category.category_id ?? category.id}
                                    value={category.category_id ?? category.id}
                                >
                                    {category.name}
                                </option>
                            ))}
                        </select>
                        <i className="fa-solid fa-chevron-down store-select-chevron" />
                    </label>

                    <div className="store-price-filter" aria-label="Lọc theo khoảng giá">
                        <label>
                            <span>Giá từ</span>
                            <input
                                type="text"
                                inputMode="numeric"
                                value={formatPriceInput(draftFilters.min_price)}
                                onChange={event =>
                                    updateDraft('min_price', formatPriceInput(event.target.value))
                                }
                                onKeyDown={handleSearchKeyDown}
                                placeholder="0đ"
                                aria-label="Giá thấp nhất"
                            />
                        </label>

                        <span className="store-price-separator">–</span>

                        <label>
                            <span>Đến</span>
                            <input
                                type="text"
                                inputMode="numeric"
                                value={formatPriceInput(draftFilters.max_price)}
                                onChange={event =>
                                    updateDraft('max_price', formatPriceInput(event.target.value))
                                }
                                onKeyDown={handleSearchKeyDown}
                                placeholder="Không giới hạn"
                                aria-label="Giá cao nhất"
                            />
                        </label>
                    </div>

                    <span className="store-toolbar-divider" />

                    <button
                        type="button"
                        className="store-apply-filter"
                        onClick={applyFilters}
                        disabled={loading}
                    >
                        <i className="fa-solid fa-filter" />
                        Lọc sản phẩm
                    </button>

                    <button
                        type="button"
                        className="store-reset-filter"
                        onClick={resetFilters}
                    >
                        <i className="fa-solid fa-rotate" />
                        Xóa bộ lọc
                    </button>
                </div>

                <span className="store-toolbar-divider store-search-divider" />

                <label className="store-search">
                    <i className="fa-solid fa-magnifying-glass" />
                    <input
                        type="search"
                        value={draftFilters.keyword}
                        onChange={event => updateDraft('keyword', event.target.value)}
                        onKeyDown={handleSearchKeyDown}
                        placeholder="Tìm kiếm sản phẩm..."
                        aria-label="Tìm kiếm sản phẩm"
                    />

                    {draftFilters.keyword && (
                        <button
                            type="button"
                            aria-label="Xóa từ khóa tìm kiếm"
                            onClick={() => updateDraft('keyword', '')}
                        >
                            <i className="fa-solid fa-xmark" />
                        </button>
                    )}
                </label>
            </section>

            <div className="store-results-heading">
                <span>{data.total.toLocaleString('vi-VN')} sản phẩm</span>
            </div>

            {error && <p className="form-error">{error}</p>}

            {loading ? (
                <Loading text="Đang tải sản phẩm..." />
            ) : data.items.length ? (
                <div className="product-grid">
                    {data.items.map(product => (
                        <ProductCard
                            key={product.product_id ?? product.id}
                            product={product}
                            onClick={() =>
                                onSelectProduct(product.product_id ?? product.id)
                            }
                            onOpenAuth={onOpenAuth}
                        />
                    ))}
                </div>
            ) : (
                <div className="empty-state store-empty">
                    <i className="fa-regular fa-face-smile" />
                    <h3>Chưa tìm thấy sản phẩm</h3>
                    <p>Thử thay đổi từ khóa hoặc danh mục nhé.</p>
                    <button className="secondary-button" onClick={resetFilters}>
                        Xóa bộ lọc
                    </button>
                </div>
            )}

            {totalPages > 1 && (
                <div className="store-pagination">
                    <form
                        className="store-pagination-jump"
                        onSubmit={event => {
                            event.preventDefault()
                            const requestedPage = Number(pageInput)

                            if (
                                !Number.isInteger(requestedPage) ||
                                requestedPage < 1 ||
                                requestedPage > totalPages
                            ) {
                                return
                            }

                            if (requestedPage !== appliedFilters.page) {
                                changePage(requestedPage)
                            }
                        }}
                    >
                        <label htmlFor="store-page-input">Đi tới trang</label>

                        <div className="store-page-input-wrap">
                            <button
                                type="button"
                                className="store-page-arrow"
                                disabled={appliedFilters.page <= 1 || loading}
                                onClick={() => changePage(appliedFilters.page - 1)}
                                aria-label="Trang trước"
                            >
                                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                    <path
                                        d="M15 18l-6-6 6-6"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </button>

                            <input
                                id="store-page-input"
                                type="number"
                                min="1"
                                max={totalPages}
                                step="1"
                                inputMode="numeric"
                                value={pageInput}
                                onChange={event => setPageInput(event.target.value)}
                                onBlur={() => {
                                    if (!pageInput) {
                                        setPageInput(String(appliedFilters.page))
                                    }
                                }}
                                aria-label={`Nhập số trang từ 1 đến ${totalPages}`}
                            />

                            <button
                                type="button"
                                className="store-page-arrow"
                                disabled={appliedFilters.page >= totalPages || loading}
                                onClick={() => changePage(appliedFilters.page + 1)}
                                aria-label="Trang tiếp theo"
                            >
                                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                    <path
                                        d="M9 18l6-6-6-6"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </button>
                        </div>

                        <span className="store-pagination-total">/ {totalPages}</span>

                        <button
                            type="submit"
                            className="store-page-go"
                            disabled={
                                loading ||
                                !/^\d+$/.test(pageInput) ||
                                Number(pageInput) < 1 ||
                                Number(pageInput) > totalPages
                            }
                        >
                            Đi
                        </button>
                    </form>
                </div>
            )}
        </main>
    )
}
