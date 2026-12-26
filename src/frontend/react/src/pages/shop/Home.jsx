import { useEffect, useState } from 'react'
import { getCategories } from '../../services/categoryService.js'
import { getProducts } from '../../services/productService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import ProductCard from '../../components/shop/ProductCard.jsx'
import '../../styles/Home.css'

const PantsIcon = () => (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
        <path d="M7 2h10l1.2 20h-4.9L12 9.5 10.7 22H5.8z" />
    </svg>
)

const SkirtIcon = () => (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
        <path d="M9 2h6l.6 3H8.4z" />
        <path d="M8 6.5h8L21 21H3z" />
    </svg>
)

function CategoryIcon({ name = '' }) {
    const n = name.toLowerCase()

    if (n.includes('chân váy')) return <SkirtIcon />
    if (n.includes('đầm') || n.includes('váy liền')) return <i className="fa-solid fa-person-dress" />
    if (n.includes('quần')) return <PantsIcon />
    if (n.includes('áo')) return <i className="fa-solid fa-shirt" />

    return <i className="fa-regular fa-gem" />
}

function extractList(response, keys = []) {
    if (Array.isArray(response)) return response

    for (const key of keys) {
        if (Array.isArray(response?.[key])) return response[key]
    }

    if (Array.isArray(response?.data)) return response.data

    return []
}

const benefits = [
    {
        icon: 'fa-solid fa-truck-fast',
        title: 'Vận chuyển nhanh',
        description: 'Giao hàng toàn quốc',
    },
    {
        icon: 'fa-solid fa-box-open',
        title: 'Đóng gói cẩn thận',
        description: 'Sản phẩm được bảo vệ kỹ',
    },
    {
        icon: 'fa-solid fa-arrows-rotate',
        title: 'Hoàn trả 7 ngày',
        description: 'Đổi trả dễ dàng, nhanh chóng',
    },
    {
        icon: 'fa-solid fa-crown',
        title: 'Ưu đãi thành viên',
        description: 'Nhiều đặc quyền hấp dẫn',
    },
]

export default function Home({ onSelectProduct, onNavigate }) {
    const [categories, setCategories] = useState([])
    const [products, setProducts] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        let active = true

        async function load(silent = false) {
            if (!silent) {
                setLoading(true)
                setError('')
            }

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
                setCategories(extractList(categoryResult.value, ['categories', 'items']))
            }

            if (productResult.status === 'fulfilled') {
                setProducts(extractList(productResult.value, ['items', 'products']))
                setError('')
            } else if (!silent) {
                setError(productResult.reason?.message || 'Không thể tải sản phẩm.')
            }

            if (!silent) setLoading(false)
        }

        load()
        const timer = setInterval(() => load(true), 60000)

        return () => {
            active = false
            clearInterval(timer)
        }
    }, [])

    const displayedCategories = categories.slice(0, 4)
    const heroProduct = products.find((product) => product.images?.length > 0)
    const heroImage = heroProduct
        ? (
            heroProduct.images.find((image) => image.is_primary)?.image_url
            || heroProduct.images[0]?.image_url
        )
        : ''

    const fallbackCategories = [
        { name: 'Áo' },
        { name: 'Quần' },
        { name: 'Chân váy' },
        { name: 'Đầm - Váy liền' },
    ]

    const categoryItems = displayedCategories.length ? displayedCategories : fallbackCategories

    return (
        <main className="home-page">
            <section className="hero-shell page-container">
                <div className="hero-copy">
                    <p className="section-eyebrow">FOUR SEASONS, FOUR STORIES</p>
                    <h1>
                        <span className="hero-less">Less drama,</span>
                        <br />
                        <em className="hero-fashion">More fashion.</em>
                    </h1>
                    <p className="hero-description">
                        Cuộc sống chẳng phải lúc nào cũng hoàn hảo, nhưng bạn luôn có thể khiến mỗi ngày trở nên rực rỡ hơn.
                    </p>
                    <button
                        className="primary-button"
                        onClick={() => onNavigate('store')}
                    >
                        Khám phá cửa hàng <i className="fa-solid fa-arrow-right" />
                    </button>
                </div>

                <div className="hero-visual">
                    {heroImage ? (
                        <button
                            type="button"
                            className="hero-visual-link"
                            onClick={() => onSelectProduct(heroProduct.product_id ?? heroProduct.id)}
                            aria-label={`Xem ${heroProduct.name}`}
                        >
                            <img src={resolveMediaUrl(heroImage)} alt={heroProduct.name} />
                        </button>
                    ) : (
                        <img src="/images/banners/hero-editorial.svg" alt="Bộ sưu tập Foury" />
                    )}
                </div>
            </section>

            <section className="home-benefits page-container" aria-label="Dịch vụ Foury">
                {benefits.map((benefit) => (
                    <div className="home-benefit" key={benefit.title}>
                        <span className="home-benefit-icon">
                            <i className={benefit.icon} aria-hidden="true" />
                        </span>
                        <span className="home-benefit-copy">
                            <strong>{benefit.title}</strong>
                            <small>{benefit.description}</small>
                        </span>
                    </div>
                ))}
            </section>

            <section className="section-block page-container home-category-section">
                <div className="section-heading">
                    <div>
                        <p className="section-eyebrow">FIND YOUR STYLE</p>
                        <h2>Khám phá theo danh mục</h2>
                    </div>
                </div>

                <div className="category-grid home-category-grid">
                    {categoryItems.map((category) => {
                        const categoryId = category.category_id ?? category.id ?? ''
                        return (
                            <button
                                className="category-chip"
                                key={categoryId || category.name}
                                onClick={() => onNavigate(
                                    'store',
                                    categoryId
                                        ? { category_id: categoryId }
                                        : { keyword: category.name }
                                )}
                            >
                                <span className="category-icon">
                                    <CategoryIcon name={category.name} />
                                </span>
                                <span>{category.name}</span>
                            </button>
                        )
                    })}
                </div>
            </section>

            <section className="home-tet-art page-container" aria-label="Hình trang trí Tết">
                <img
                    src="/images/tetIcon/tet-pic.png"
                    alt="Tranh trang trí Tết với hoa đào, đèn lồng, bánh chưng và dải lụa"
                    loading="lazy"
                />
            </section>

            <section className="section-block page-container home-newest-section">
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
                                onClick={() => onSelectProduct(product.product_id ?? product.id)}
                            />
                        ))}
                    </div>
                ) : (
                    <p className="empty-inline">Chưa có sản phẩm để hiển thị.</p>
                )}
            </section>
        </main>
    )
}
