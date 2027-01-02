import { useEffect, useMemo, useState } from 'react'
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
    if (Array.isArray(response)) return { items: response, total: response.length }
    const items = response?.items ?? response?.products ?? response?.data?.items ?? response?.data?.products ?? (Array.isArray(response?.data) ? response.data : [])
    return {
        items: Array.isArray(items) ? items : [],
        total: Number(response?.total ?? response?.total_items ?? response?.data?.total ?? response?.data?.total_items ?? items.length),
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
        min_price: filters.min_price ?? '',
        max_price: filters.max_price ?? '',
    }
}

function normalizeText(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export default function Products({ onSelectProduct, onOpenAuth, initialFilters = {} }) {
    const [categories, setCategories] = useState([])
    const [draftFilters, setDraftFilters] = useState(() => normalizeInitialFilters(initialFilters))
    const [appliedFilters, setAppliedFilters] = useState(() => normalizeInitialFilters(initialFilters))
    const [data, setData] = useState({ items: [], total: 0 })
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [pageInput, setPageInput] = useState('1')
    const [filterOpen, setFilterOpen] = useState(false)

    const visibleCategories = useMemo(() => categories.filter(category => {
        const name = normalizeText(category.name)
        return !name.includes('phu kien') && !name.includes('accessor')
    }), [categories])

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
        return () => { active = false }
    }, [])

    useEffect(() => {
        let active = true
        async function loadProducts() {
            setLoading(true)
            setError('')
            try {
                const { keyword, category_id, min_price, max_price, page, limit } = appliedFilters
                const params = { keyword, category_id, min_price, max_price, page, limit }
                Object.keys(params).forEach(key => {
                    if (params[key] === '' || params[key] === null || params[key] === undefined) delete params[key]
                })
                const result = await getProducts(params)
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
        return () => { active = false }
    }, [appliedFilters])

    function updateDraft(key, value) {
        setDraftFilters(current => ({ ...current, [key]: value }))
    }

    function applyFilters() {
        const minValue = parsePriceInput(draftFilters.min_price)
        const maxValue = parsePriceInput(draftFilters.max_price)
        const minPrice = minValue === '' ? null : minValue
        const maxPrice = maxValue === '' ? null : maxValue
        if (minPrice !== null && (!Number.isFinite(minPrice) || minPrice < 0)) {
            setError('Giá từ không hợp lệ.')
            return
        }
        if (maxPrice !== null && (!Number.isFinite(maxPrice) || maxPrice < 0)) {
            setError('Giá đến không hợp lệ.')
            return
        }
        if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
            setError('Giá từ không được lớn hơn giá đến.')
            return
        }
        setError('')
        setAppliedFilters(current => ({
            ...current,
            keyword: draftFilters.keyword.trim(),
            category_id: draftFilters.category_id,
            min_price: minValue,
            max_price: maxValue,
            page: 1,
        }))
        setDraftFilters(current => ({ ...current, min_price: minValue, max_price: maxValue }))
        setFilterOpen(false)
    }

    function resetFilters() {
        const reset = { ...initialFilterValues }
        setDraftFilters(reset)
        setAppliedFilters(reset)
        setError('')
    }

    function changePage(nextPage) {
        setAppliedFilters(current => ({ ...current, page: nextPage }))
        setDraftFilters(current => ({ ...current, page: nextPage }))
    }

    function handleSearch(event) {
        if (event.key === 'Enter') {
            event.preventDefault()
            setAppliedFilters(current => ({ ...current, keyword: draftFilters.keyword.trim(), page: 1 }))
        }
    }

    const totalPages = Math.max(1, Math.ceil(data.total / appliedFilters.limit))
    const hasPriceFilter = appliedFilters.min_price !== '' || appliedFilters.max_price !== ''
    const hasAnyFilter = Boolean(appliedFilters.keyword || appliedFilters.category_id || hasPriceFilter)
    const activeCategoryName = visibleCategories.find(category => String(category.category_id ?? category.id) === String(appliedFilters.category_id))?.name

    return (
        <main className="page-container store-page store-editorial-page">
            <header className="store-hero">
                <p className="section-eyebrow">DISCOVER YOUR STYLE</p>
                <h1>Cửa hàng Foury</h1>
                <div className="store-hero-divider"><span /><i className="fa-solid fa-asterisk" /><span /></div>
                <p>Tìm thiết kế phù hợp với phong cách và nhịp sống của bạn.</p>
            </header>

            <section className="store-editorial-toolbar" aria-label="Danh mục và tìm kiếm sản phẩm">
                <nav className="store-category-tabs" aria-label="Danh mục sản phẩm">
                    <button type="button" className={!appliedFilters.category_id ? 'active' : ''} onClick={() => {
                        updateDraft('category_id', '')
                        setAppliedFilters(current => ({ ...current, category_id: '', page: 1 }))
                    }}>Tất cả</button>
                    {visibleCategories.map(category => {
                        const id = category.category_id ?? category.id
                        return <button type="button" key={id} className={String(appliedFilters.category_id) === String(id) ? 'active' : ''} onClick={() => {
                            updateDraft('category_id', String(id))
                            setAppliedFilters(current => ({ ...current, category_id: String(id), page: 1 }))
                        }}>{category.name}</button>
                    })}
                </nav>
                <div className="store-editorial-search-wrap">
                    <label className="store-editorial-search">
                        <i className="fa-solid fa-magnifying-glass" />
                        <input type="search" value={draftFilters.keyword} onChange={event => updateDraft('keyword', event.target.value)} onKeyDown={handleSearch} placeholder="Tìm kiếm sản phẩm..." aria-label="Tìm kiếm sản phẩm" />
                        {draftFilters.keyword && <button type="button" aria-label="Xóa từ khóa" onClick={() => {
                            updateDraft('keyword', '')
                            setAppliedFilters(current => ({ ...current, keyword: '', page: 1 }))
                        }}><i className="fa-solid fa-xmark" /></button>}
                    </label>
                    <button type="button" className={`store-editorial-filter-button${hasPriceFilter ? ' has-filter' : ''}`} onClick={() => setFilterOpen(true)}><i className="fa-solid fa-sliders" /> Bộ lọc{hasPriceFilter && <span className="store-filter-dot" />}</button>
                </div>
            </section>

            <section className="store-editorial-results">
                <div className="store-results-summary">
                    <strong>{data.total.toLocaleString('vi-VN')} sản phẩm</strong>
                    <div className="store-active-filters">
                        {activeCategoryName && <span className="store-active-chip">{activeCategoryName}<button type="button" onClick={() => {
                            updateDraft('category_id', '')
                            setAppliedFilters(current => ({ ...current, category_id: '', page: 1 }))
                        }} aria-label="Bỏ lọc danh mục">×</button></span>}
                        {appliedFilters.keyword && <span className="store-active-chip">Từ khóa: {appliedFilters.keyword}<button type="button" onClick={() => {
                            updateDraft('keyword', '')
                            setAppliedFilters(current => ({ ...current, keyword: '', page: 1 }))
                        }} aria-label="Bỏ từ khóa">×</button></span>}
                        {hasPriceFilter && <span className="store-active-chip">Giá: {appliedFilters.min_price !== '' ? `${formatPriceInput(appliedFilters.min_price)}đ` : '0đ'} – {appliedFilters.max_price !== '' ? `${formatPriceInput(appliedFilters.max_price)}đ` : 'Không giới hạn'}<button type="button" onClick={() => {
                            updateDraft('min_price', '')
                            updateDraft('max_price', '')
                            setAppliedFilters(current => ({ ...current, min_price: '', max_price: '', page: 1 }))
                        }} aria-label="Bỏ lọc giá">×</button></span>}
                        {hasAnyFilter && <button type="button" className="store-clear-all" onClick={resetFilters}>Xóa tất cả</button>}
                    </div>
                </div>

                {error && <p className="form-error">{error}</p>}
                {loading ? <Loading text="Đang tải sản phẩm..." /> : data.items.length ? (
                    <div className="product-grid store-editorial-grid">
                        {data.items.map(product => <ProductCard key={product.product_id ?? product.id} product={product} onClick={() => onSelectProduct(product.product_id ?? product.id)} onOpenAuth={onOpenAuth} />)}
                    </div>
                ) : (
                    <div className="empty-state store-empty"><i className="fa-regular fa-face-smile" /><h3>Chưa tìm thấy sản phẩm</h3><p>Thử thay đổi từ khóa, danh mục hoặc khoảng giá nhé.</p><button className="secondary-button" onClick={resetFilters}>Xóa bộ lọc</button></div>
                )}
            </section>

            {!loading && totalPages > 1 && <div className="store-pagination store-editorial-pagination">
                <form className="store-pagination-jump" onSubmit={event => {
                    event.preventDefault()
                    const requestedPage = Number(pageInput)
                    if (Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= totalPages && requestedPage !== appliedFilters.page) changePage(requestedPage)
                }}>
                    <label htmlFor="store-page-input">Đi tới trang</label>
                    <div className="store-page-input-wrap">
                        <button type="button" className="store-page-arrow" disabled={appliedFilters.page <= 1 || loading} onClick={() => changePage(appliedFilters.page - 1)} aria-label="Trang trước"><i className="fa-solid fa-chevron-left" /></button>
                        <input id="store-page-input" type="number" min="1" max={totalPages} step="1" inputMode="numeric" value={pageInput} onChange={event => setPageInput(event.target.value)} onBlur={() => { if (!pageInput) setPageInput(String(appliedFilters.page)) }} aria-label={`Nhập số trang từ 1 đến ${totalPages}`} />
                        <button type="button" className="store-page-arrow" disabled={appliedFilters.page >= totalPages || loading} onClick={() => changePage(appliedFilters.page + 1)} aria-label="Trang tiếp theo"><i className="fa-solid fa-chevron-right" /></button>
                    </div>
                    <span className="store-pagination-total">/ {totalPages}</span>
                    <button type="submit" className="store-page-go" disabled={loading || !/^\d+$/.test(pageInput) || Number(pageInput) < 1 || Number(pageInput) > totalPages}>Đi</button>
                </form>
            </div>}

            {filterOpen && <div className="store-filter-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setFilterOpen(false) }}>
                <aside className="store-filter-drawer" role="dialog" aria-modal="true" aria-labelledby="store-filter-title">
                    <div className="store-filter-header"><div><i className="fa-solid fa-sliders" /><h2 id="store-filter-title">Bộ lọc</h2></div><button type="button" onClick={() => setFilterOpen(false)} aria-label="Đóng bộ lọc"><i className="fa-solid fa-xmark" /></button></div>
                    <div className="store-filter-content">
                        <section className="store-filter-section"><h3><i className="fa-solid fa-tag" /> Khoảng giá</h3>
                            <div className="store-filter-price-fields">
                                <label><span>Giá từ</span><div><input type="text" inputMode="numeric" value={formatPriceInput(draftFilters.min_price)} onChange={event => updateDraft('min_price', formatPriceInput(event.target.value))} placeholder="0" aria-label="Giá từ" /><b>₫</b></div></label>
                                <span className="store-filter-dash">–</span>
                                <label><span>Đến giá</span><div><input type="text" inputMode="numeric" value={formatPriceInput(draftFilters.max_price)} onChange={event => updateDraft('max_price', formatPriceInput(event.target.value))} placeholder="Không giới hạn" aria-label="Đến giá" /><b>₫</b></div></label>
                            </div>
                            <p className="store-filter-hint"><i className="fa-regular fa-circle-info" /> Nhập khoảng giá bạn mong muốn. Để trống nếu không giới hạn.</p>
                        </section>
                    </div>
                    <div className="store-filter-footer"><button type="button" className="store-filter-reset" onClick={() => {
                        updateDraft('min_price', '')
                        updateDraft('max_price', '')
                        setAppliedFilters(current => ({ ...current, min_price: '', max_price: '', page: 1 }))
                        setError('')
                    }}><i className="fa-solid fa-rotate-left" /> Xóa lọc</button><button type="button" className="store-filter-apply" onClick={applyFilters}><i className="fa-solid fa-check" /> Áp dụng</button></div>
                </aside>
            </div>}
        </main>
    )
}
