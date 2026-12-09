// Trang chủ Soléa theo bố cục và phong cách giao diện cũ

import { useEffect, useState } from 'react'
import { getCategories } from '../../services/categoryService.js'
import { getProducts } from '../../services/productService.js'
import ProductCard from '../../components/shop/ProductCard.jsx'

const seasons = [
    {
        title: 'Spring Bloom',
        subtitle: 'Nhẹ nhàng đón nắng mới',
        image: '/images/banners/season-spring.svg',
        description: 'Sắc màu dịu dàng và chất liệu thoải mái cho những ngày đầy nắng.',
    },
    {
        title: 'Summer Muse',
        subtitle: 'Tự do trong từng chuyển động',
        image: '/images/banners/season-summer.svg',
        description: 'Những thiết kế thoáng nhẹ, đồng hành cùng bạn trong mùa hè.',
    },
]

const inspirations = [
    {
        title: 'Soft & Feminine',
        subtitle: 'Nét dịu dàng trong từng chi tiết',
        image: '/images/banners/inspiration-soft.svg',
    },
    {
        title: 'Everyday Chic',
        subtitle: 'Đơn giản nhưng vẫn cuốn hút',
        image: '/images/banners/inspiration-chic.svg',
    },
    {
        title: 'Modern Classic',
        subtitle: 'Thanh lịch theo cách riêng',
        image: '/images/banners/inspiration-classic.svg',
    },
]

function extractList(response, keys = []) {
    if (Array.isArray(response)) return response

    for (const key of keys) {
        if (Array.isArray(response?.[key])) return response[key]
    }

    if (Array.isArray(response?.data)) return response.data

    return []
}

export default function Home({ onSelectProduct, onNavigate }) {
    const [categories, setCategories] = useState([])
    const [products, setProducts] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    useEffect(() => {
        let active = true

        async function load() {
            setLoading(true)
            setError('')

            const [categoryResult, productResult] = await Promise.allSettled([
                getCategories(),
                getProducts({
                    page: 1,
                    limit: 8,
                    sort: 'newest',
                }),
            ])

            if (!active) return

            if (categoryResult.status === 'fulfilled') {
                setCategories(
                    extractList(categoryResult.value, ['categories', 'items'])
                )
            }

            if (productResult.status === 'fulfilled') {
                const productList = extractList(
                    productResult.value,
                    ['items', 'products']
                )

                setProducts(productList)
            } else {
                setError(
                    productResult.reason?.message || 'Không thể tải sản phẩm.'
                )
            }

            setLoading(false)
        }

        load()

        return () => {
            active = false
        }
    }, [])

    const fallbackCategories = [
        { name: 'Váy', category_id: '' },
        { name: 'Áo', category_id: '' },
        { name: 'Quần', category_id: '' },
        { name: 'Phụ kiện', category_id: '' },
    ]

    const displayedCategories = categories.length
        ? categories
        : fallbackCategories

    return (
        <main>
            <section className="hero-shell page-container">
                <div className="hero-copy">
                    <p className="section-eyebrow">FASHION FOR A BRIGHTER YOU</p>
                    <h1>
                        Phong cách của bạn,
                        <br />
                        <em>theo cách riêng.</em>
                    </h1>
                    <p className="hero-description">
                        Khám phá những thiết kế tinh tế, dễ ứng dụng và phù hợp với từng
                        khoảnh khắc trong ngày.
                    </p>
                    <button
                        className="primary-button"
                        onClick={() => onNavigate('store')}
                    >
                        Khám phá cửa hàng <i className="fa-solid fa-arrow-right" />
                    </button>
                </div>

                <div className="hero-visual">
                    <img src="/images/banners/hero-editorial.svg" alt="Bộ sưu tập Soléa" />
                </div>
            </section>

            <section className="section-block page-container">
                <div className="section-heading">
                    <div>
                        <p className="section-eyebrow">FIND YOUR STYLE</p>
                        <h2>Khám phá theo danh mục</h2>
                    </div>
                    <button className="text-link" onClick={() => onNavigate('store')}>
                        Xem tất cả <i className="fa-solid fa-arrow-right" />
                    </button>
                </div>

                <div className="category-grid">
                    {displayedCategories.slice(0, 8).map((category, index) => {
                        const categoryId = category.category_id ?? category.id ?? ''

                        return (
                            <button
                                className="category-chip"
                                key={categoryId || category.name}
                                onClick={() =>
                                    onNavigate(
                                        'store',
                                        categoryId
                                            ? { category_id: categoryId }
                                            : { keyword: category.name }
                                    )
                                }
                            >
                                <span className="category-icon">
                                    <i
                                        className={[
                                            'fa-solid fa-person-dress',
                                            'fa-solid fa-shirt',
                                            'fa-solid fa-socks',
                                            'fa-regular fa-gem',
                                        ][index % 4]}
                                    />
                                </span>
                                <span>{category.name}</span>
                            </button>
                        )
                    })}
                </div>
            </section>

            <section className="section-block page-container">
                <div className="center-heading">
                    <p className="section-eyebrow">CURATED FOR YOU</p>
                    <h2>Chạm vào sắc mùa</h2>
                    <p>Những cảm hứng nhỏ cho tủ đồ của bạn.</p>
                </div>

                <div className="season-grid">
                    {seasons.map((season) => (
                        <article className="season-card" key={season.title}>
                            <img src={season.image} alt={season.title} />
                            <div>
                                <span>{season.subtitle}</span>
                                <h3>{season.title}</h3>
                                <p>{season.description}</p>
                                <button
                                    className="text-link"
                                    onClick={() => onNavigate('store')}
                                >
                                    Khám phá <i className="fa-solid fa-arrow-right" />
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            <section className="section-block page-container">
                <div className="section-heading">
                    <div>
                        <p className="section-eyebrow">JUST ARRIVED</p>
                        <h2>Sản phẩm mới nhất</h2>
                    </div>
                    <button className="text-link" onClick={() => onNavigate('store')}>
                        Đến cửa hàng <i className="fa-solid fa-arrow-right" />
                    </button>
                </div>

                {loading ? (
                    <p className="loading-text">Đang tải sản phẩm...</p>
                ) : error ? (
                    <p className="form-error">{error}</p>
                ) : products.length ? (
                    <div className="product-grid">
                        {products.slice(0, 8).map((product) => (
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
                    <p className="empty-inline">Chưa có sản phẩm để hiển thị.</p>
                )}
            </section>

            <section className="section-block page-container inspiration-section">
                <div className="center-heading">
                    <p className="section-eyebrow">THE SOLEÁ EDIT</p>
                    <h2>Cảm hứng mặc đẹp</h2>
                    <p>
                        Mỗi ngày là một cơ hội để kể câu chuyện phong cách của riêng bạn.
                    </p>
                </div>

                <div className="inspiration-grid">
                    {inspirations.map((item) => (
                        <article className="inspiration-card" key={item.title}>
                            <img src={item.image} alt={item.title} />
                            <div>
                                <h3>{item.title}</h3>
                                <p>{item.subtitle}</p>
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            <section className="newsletter page-container">
                <p className="section-eyebrow">A LITTLE NOTE FROM SOLÉA</p>
                <h2>Nhận cảm hứng mới mỗi tuần</h2>
                <p>Những bộ sưu tập mới và gợi ý phối đồ dành riêng cho bạn.</p>

                <form
                    onSubmit={(event) => {
                        event.preventDefault()
                        alert('Cảm ơn bạn đã quan tâm đến Soléa!')
                    }}
                >
                    <input
                        type="email"
                        placeholder="Địa chỉ email của bạn"
                        required
                    />
                    <button className="primary-button" type="submit">
                        Đăng ký
                    </button>
                </form>
            </section>
        </main>
    )
}
