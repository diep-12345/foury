
// Trang cửa hàng với tìm kiếm, bộ lọc, sắp xếp và phân trang từ API

import { useEffect, useState } from 'react'
import { getCategories } from '../../services/categoryService.js'
import { getProducts } from '../../services/productService.js'
import ProductCard from '../../components/shop/ProductCard.jsx'
import ProductSearch from '../../components/shop/ProductSearch.jsx'
import ProductFilter from '../../components/shop/ProductFilter.jsx'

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

export default function Store({ onSelectProduct, initialFilters = {} }) {
    const [categories, setCategories] = useState([])

    const [filters, setFilters] = useState({
        keyword: initialFilters.keyword || '',
        category_id: initialFilters.category_id || '',
        min_price: '',
        max_price: '',
        size: '',
        color: '',
        sort: 'newest',
        page: 1,
        limit: 12,
    })

    const [data, setData] = useState({
        items: [],
        total: 0,
    })

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        let active = true

        async function loadCategories() {
            try {
                const result = await getCategories()

                if (active) {
                    setCategories(extractCategories(result))
                }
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

        const timer = setTimeout(async () => {
            setLoading(true)
            setError('')

            try {
                const result = await getProducts(filters)

                if (active) {
                    setData(extractProducts(result))
                }
            } catch (err) {
                if (active) {
                    setError(err.message || 'Không thể tải danh sách sản phẩm.')
                    setData({ items: [], total: 0 })
                }
            } finally {
                if (active) {
                    setLoading(false)
                }
            }
        }, 250)

        return () => {
            active = false
            clearTimeout(timer)
        }
    }, [filters])

    function update(key, value) {
        setFilters((current) => ({
            ...current,
            [key]: value,
            page: 1,
        }))
    }

    function reset() {
        setFilters({
            keyword: '',
            category_id: '',
            min_price: '',
            max_price: '',
            size: '',
            color: '',
            sort: 'newest',
            page: 1,
            limit: 12,
        })
    }

    const totalPages = Math.max(
        1,
        Math.ceil(data.total / filters.limit)
    )

    return (
        <main className="page-container store-page">
            <div className="store-title">
                <p className="section-eyebrow">DISCOVER YOUR STYLE</p>
                <h1>Cửa hàng Soléa</h1>
                <p>Tìm thiết kế phù hợp với phong cách và nhịp sống của bạn.</p>
            </div>

            <section className="store-toolbar">
                <label className="search-field">
                    <i className="fa-solid fa-magnifying-glass" />
                    <input
                        value={filters.keyword}
                        onChange={(e) => update('keyword', e.target.value)}
                        placeholder="Tìm kiếm sản phẩm..."
                    />
                </label>

                <select
                    value={filters.category_id}
                    onChange={(e) => update('category_id', e.target.value)}
                >
                    <option value="">Tất cả danh mục</option>
                    {categories.map((category) => (
                        <option
                            key={category.category_id ?? category.id}
                            value={category.category_id ?? category.id}
                        >
                            {category.name}
                        </option>
                    ))}
                </select>

                <select
                    value={filters.sort}
                    onChange={(e) => update('sort', e.target.value)}
                >
                    <option value="newest">Mới nhất</option>
                    <option value="price_asc">Giá tăng dần</option>
                    <option value="price_desc">Giá giảm dần</option>
                </select>
            </section>

            <section className="filter-row">
                <label>
                    Giá từ
                    <input
                        type="number"
                        min="0"
                        value={filters.min_price}
                        onChange={(e) => update('min_price', e.target.value)}
                        placeholder="0"
                    />
                </label>

                <label>
                    Đến
                    <input
                        type="number"
                        min="0"
                        value={filters.max_price}
                        onChange={(e) => update('max_price', e.target.value)}
                        placeholder="Không giới hạn"
                    />
                </label>

                <label>
                    Size
                    <input
                        value={filters.size}
                        onChange={(e) => update('size', e.target.value)}
                        placeholder="S, M, L..."
                    />
                </label>

                <label>
                    Màu sắc
                    <input
                        value={filters.color}
                        onChange={(e) => update('color', e.target.value)}
                        placeholder="Trắng, đen..."
                    />
                </label>

                <button className="filter-reset" onClick={reset}>
                    Xóa bộ lọc
                </button>
            </section>

            <div className="results-heading">
                <span>{data.total} sản phẩm</span>
                <span>Trang {filters.page}/{totalPages}</span>
            </div>

            {error && <p className="form-error">{error}</p>}

            {loading ? (
                <p className="loading-text">Đang tải sản phẩm...</p>
            ) : data.items.length ? (
                <div className="product-grid">
                    {data.items.map((product) => (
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
                    <p>Thử thay đổi từ khóa hoặc bộ lọc nhé.</p>
                    <button className="secondary-button" onClick={reset}>
                        Xóa bộ lọc
                    </button>
                </div>
            )}

            <div className="pagination">
                <button
                    disabled={filters.page <= 1 || loading}
                    onClick={() =>
                        setFilters((current) => ({
                            ...current,
                            page: current.page - 1,
                        }))
                    }
                >
                    Trước
                </button>

                <span>{filters.page} / {totalPages}</span>

                <button
                    disabled={filters.page >= totalPages || loading}
                    onClick={() =>
                        setFilters((current) => ({
                            ...current,
                            page: current.page + 1,
                        }))
                    }
                >
                    Sau
                </button>
            </div>
        </main>
    )
}
