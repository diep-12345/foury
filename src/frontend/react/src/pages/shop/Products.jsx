
import { useEffect, useState } from 'react'
import { getCategories } from '../../services/categoryService.js'
import {
    PAGE_SIZE,
    getStorePage,
    prefetchStorePage,
    getLastFilters,
    rememberFilters,
} from '../../services/storeFeed.js'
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
    limit: PAGE_SIZE,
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

export default function Store({ onSelectProduct, initialFilters = {} }) {
    // Quay lại từ trang chi tiết thì mở đúng trang và bộ lọc đang xem
    const [startFilters] = useState(() =>
        (!Object.keys(initialFilters).length && getLastFilters()) ||
        normalizeInitialFilters(initialFilters)
    )
    const [categories, setCategories] = useState([])
    const [draftFilters, setDraftFilters] = useState(startFilters)
    const [appliedFilters, setAppliedFilters] = useState(startFilters)
    const [data, setData] = useState({
        items: [],
        total: 0,
    })
    const [feedVersion, setFeedVersion] = useState(0)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [pageInput, setPageInput] = useState(() => String(startFilters.page))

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
        rememberFilters(appliedFilters)
        setLoading(true)
        setError('')

        getStorePage(appliedFilters)
            .then(result => {
                if (!active) return
                setData(result)

                // Tải sẵn trang kế tiếp
                if (appliedFilters.page * appliedFilters.limit < result.total) {
                    prefetchStorePage({ ...appliedFilters, page: appliedFilters.page + 1 })
                }
            })
            .catch(err => {
                if (active) {
                    setError(err.message || 'Không thể tải danh sách sản phẩm.')
                    setData({ items: [], total: 0 })
                }
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [appliedFilters, feedVersion])

    // Đăng nhập / đăng xuất: bộ nhớ đã được xóa, tải lại
    useEffect(() => {
        const reload = () => setFeedVersion(version => version + 1)
        window.addEventListener('foury:auth-changed', reload)
        return () => window.removeEventListener('foury:auth-changed', reload)
    }, [])

    function updateDraft(key, value) {
        setDraftFilters(current => ({
            ...current,
            [key]: value,
        }))
    }

    function applyFilters() {
        setPageInput('1')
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
        setPageInput('1')
        setDraftFilters(reset)
        setAppliedFilters(reset)
    }

    function changePage(nextPage) {
        setPageInput(String(nextPage))
        setAppliedFilters(current => ({
            ...current,
            page: nextPage,
        }))
        setDraftFilters(current => ({
            ...current,
            page: nextPage,
        }))
    }

    const displayedItems = data.items
    const effectiveTotal = data.total

    const totalPages = Math.max(
        1,
        Math.ceil(effectiveTotal / appliedFilters.limit)
    )

    const displayedStart = (appliedFilters.page - 1) * appliedFilters.limit + 1
    const displayedEnd = displayedStart + displayedItems.length - 1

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
                                setPageInput('1')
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

                    <label className="store-select-wrap store-sort-wrap">
                        <i className="fa-solid fa-arrow-down-wide-short" />
                        <select
                            aria-label="Sắp xếp sản phẩm"
                            value={draftFilters.sort}
                            onChange={event => {
                                const sort = event.target.value
                                setDraftFilters(current => ({
                                    ...current,
                                    sort,
                                    page: 1,
                                }))
                                setPageInput('1')
                                setAppliedFilters(current => ({
                                    ...current,
                                    sort,
                                    page: 1,
                                    limit: initialFilterValues.limit,
                                }))
                            }}
                        >
                            <option value="newest">Mới nhất</option>
                            <option value="price_asc">Giá thấp đến cao</option>
                            <option value="price_desc">Giá cao đến thấp</option>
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
                <span>{effectiveTotal.toLocaleString('vi-VN')} sản phẩm</span>
                <span>Trang {appliedFilters.page}/{totalPages}</span>
            </div>

            {error && <p className="form-error">{error}</p>}

            {loading ? (
                <Loading text="Đang tải sản phẩm..." />
            ) : displayedItems.length ? (
                <div className="product-grid">
                    {displayedItems.map(product => (
                        <ProductCard
                            key={product.product_id ?? product.id}
                            product={product}
                            onClick={() =>
                                onSelectProduct(product.product_id ?? product.id)
                            }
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
                    <span className="store-pagination-summary">
                        Hiển thị {displayedStart}
                        {' – '}
                        {displayedEnd}
                        {' trong '}
                        {effectiveTotal.toLocaleString('vi-VN')} sản phẩm
                    </span>

                    <div className="store-pagination-controls">
                        <button
                            type="button"
                            className="store-pagination-arrow"
                            aria-label="Trang trước"
                            disabled={appliedFilters.page <= 1 || loading}
                            onClick={() => changePage(appliedFilters.page - 1)}
                        >
                            <i className="fa-solid fa-chevron-left" />
                        </button>

                        <span className="store-pagination-current">
                            {appliedFilters.page}
                        </span>

                        <button
                            type="button"
                            className="store-pagination-arrow"
                            aria-label="Trang tiếp theo"
                            disabled={appliedFilters.page >= totalPages || loading}
                            onClick={() => changePage(appliedFilters.page + 1)}
                        >
                            <i className="fa-solid fa-chevron-right" />
                        </button>
                    </div>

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
                        <span className="store-pagination-total">/ {totalPages}</span>
                        <button
                            type="submit"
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
