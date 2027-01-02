
import { useEffect, useRef, useState } from 'react'
import { getCategories } from '../../services/categoryService.js'
import { getProducts } from '../../services/productService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import ProductCard from '../../components/shop/ProductCard.jsx'
import '../../styles/Home.css'

const homeSections = [
    { id: 'home-featured', title: 'Sản phẩm nổi bật' },
    { id: 'home-newest', title: 'Sản phẩm mới nhất' },
    { id: 'home-about', title: 'Về Foury' },
    { id: 'home-faq', title: 'Câu hỏi thường gặp' },
]

function HomeScrollProgress() {
    const barRef = useRef(null)

    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
        let rafId = null

        const update = () => {
            rafId = null
            const doc = document.documentElement
            const max = Math.max(1, doc.scrollHeight - window.innerHeight)
            const progress = Math.max(0, Math.min(1, window.scrollY / max))
            if (barRef.current) {
                barRef.current.style.transform = `scaleX(${progress})`
            }
        }

        const onScroll = () => {
            if (rafId === null) rafId = window.requestAnimationFrame(update)
        }

        update()
        window.addEventListener('scroll', onScroll, { passive: true })
        window.addEventListener('resize', onScroll, { passive: true })
        return () => {
            if (rafId !== null) window.cancelAnimationFrame(rafId)
            window.removeEventListener('scroll', onScroll)
            window.removeEventListener('resize', onScroll)
        }
    }, [])

    return (
        <div className="home-scroll-progress" aria-hidden="true">
            <span ref={barRef} className="home-scroll-progress-bar" />
        </div>
    )
}

function HomeSectionNav() {
    const [active, setActive] = useState(0)
    const [position, setPosition] = useState(() => window.innerHeight * 0.48)
    const navRef = useRef(null)
    const dragRef = useRef(null)

    useEffect(() => {
        const elements = homeSections
            .map(({ id }) => document.getElementById(id))
            .filter(Boolean)

        if (!elements.length) return

        const observer = new IntersectionObserver((entries) => {
            const visible = entries
                .filter(entry => entry.isIntersecting)
                .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]

            if (visible) {
                const index = homeSections.findIndex(
                    section => section.id === visible.target.id
                )
                if (index >= 0) setActive(index)
            }
        }, {
            rootMargin: '-18% 0px -55% 0px',
            threshold: [0, 0.1, 0.25, 0.5]
        })

        elements.forEach(element => observer.observe(element))
        return () => observer.disconnect()
    }, [])

    useEffect(() => {
        const handleMove = (event) => {
            if (!dragRef.current || !navRef.current) return

            const { startY, startTop, pointerId } = dragRef.current
            if (event.pointerId !== pointerId) return

            const navHeight = navRef.current.offsetHeight
            const minTop = navHeight / 2 + 8
            const maxTop = window.innerHeight - navHeight / 2 - 8
            const nextTop = startTop + event.clientY - startY

            setPosition(Math.max(minTop, Math.min(maxTop, nextTop)))
        }

        const handleUp = (event) => {
            if (
                dragRef.current &&
                event.pointerId === dragRef.current.pointerId
            ) {
                dragRef.current = null
            }
        }

        const handleResize = () => {
            const navHeight = navRef.current?.offsetHeight || 54
            setPosition(current =>
                Math.max(
                    navHeight / 2 + 8,
                    Math.min(window.innerHeight - navHeight / 2 - 8, current)
                )
            )
        }

        window.addEventListener('pointermove', handleMove)
        window.addEventListener('pointerup', handleUp)
        window.addEventListener('pointercancel', handleUp)
        window.addEventListener('resize', handleResize)

        return () => {
            window.removeEventListener('pointermove', handleMove)
            window.removeEventListener('pointerup', handleUp)
            window.removeEventListener('pointercancel', handleUp)
            window.removeEventListener('resize', handleResize)
        }
    }, [])

    const goTo = (index) => {
        setActive(index)
        document.getElementById(homeSections[index].id)?.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        })
    }

    const startDrag = (event) => {
        if (event.target.closest('button')) return

        const rect = navRef.current?.getBoundingClientRect()
        if (!rect) return

        dragRef.current = {
            startY: event.clientY,
            startTop: rect.top + rect.height / 2,
            pointerId: event.pointerId
        }

        navRef.current.setPointerCapture(event.pointerId)
    }

    return (
        <div
            ref={navRef}
            className="home-section-nav"
            style={{ top: `${position}px` }}
            onPointerDown={startDrag}
            aria-label="Điều hướng các khu vực trang chủ"
        >
            <div className="home-section-nav-pill">
                <div className="home-section-nav-dots">
                    {homeSections.map((section, index) => (
                        <button
                            key={section.id}
                            type="button"
                            className={`home-section-nav-dot${active === index ? ' is-active' : ''}`}
                            onClick={() => goTo(index)}
                            aria-label={`Đi tới ${section.title}`}
                            aria-current={active === index ? 'location' : undefined}
                        />
                    ))}
                </div>

                <span className="home-section-nav-label">
                    {homeSections[active].title}
                </span>
            </div>
        </div>
    )
}

function extractList(response, keys = []) {
    if (Array.isArray(response)) return response

    for (const key of keys) {
        if (Array.isArray(response?.[key])) return response[key]
    }

    if (Array.isArray(response?.data)) return response.data

    return []
}

function normalizeCategoryName(value = '') {
    return String(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/đ/g, 'd')
        .trim()
}

function FeaturedCategories({ categories, products, loading, onSelectProduct, onNavigate }) {
    const [activeIndex, setActiveIndex] = useState(0)
    const [hovered, setHovered] = useState(false)
    const tabsRef = useRef(null)
    const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false })
    const imageRef = useRef(null)

    const items = categories.map(category => {
        const id = category.category_id ?? category.id
        const name = category.name || 'Danh mục'
        const product = products.find(item => {
            const productCategoryId = item.category_id ?? item.category?.category_id ?? item.category?.id
            if (id != null && productCategoryId != null) return String(id) === String(productCategoryId)
            return normalizeCategoryName(item.category_name ?? item.category?.name ?? '') === normalizeCategoryName(name)
        })
        return { category, id, name, product }
    }).filter(item => item.product)

    const currentIndex = items.length ? activeIndex % items.length : 0

    useEffect(() => {
        if (!hovered || items.length < 2) return undefined
        const timer = window.setInterval(() => {
            setActiveIndex(index => (index + 1) % items.length)
        }, 3000)
        return () => window.clearInterval(timer)
    }, [hovered, items.length])

    useEffect(() => {
        const container = tabsRef.current
        if (!container || !items.length) return undefined

        const updateIndicator = () => {
            const activeTab = container.querySelectorAll('.home-featured-tab')[currentIndex]
            if (!activeTab) return
            setIndicator({
                left: activeTab.offsetLeft,
                width: activeTab.offsetWidth,
                ready: true,
            })
        }

        updateIndicator()
        window.addEventListener('resize', updateIndicator)
        return () => window.removeEventListener('resize', updateIndicator)
    }, [currentIndex, items.length])

    const handleImageMove = (event) => {
        const el = imageRef.current
        if (!el) return
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const rect = el.getBoundingClientRect()
        const px = (event.clientX - rect.left) / rect.width
        const py = (event.clientY - rect.top) / rect.height
        const rx = (0.5 - py) * 7
        const ry = (px - 0.5) * 9
        el.style.setProperty('--tilt-rx', `${rx.toFixed(2)}deg`)
        el.style.setProperty('--tilt-ry', `${ry.toFixed(2)}deg`)
        el.style.setProperty('--spot-x', `${(px * 100).toFixed(1)}%`)
        el.style.setProperty('--spot-y', `${(py * 100).toFixed(1)}%`)
    }

    const handleImageLeave = () => {
        const el = imageRef.current
        if (!el) return
        el.style.setProperty('--tilt-rx', '0deg')
        el.style.setProperty('--tilt-ry', '0deg')
    }

    if (!items.length) return <p className="empty-inline">{loading ? 'Đang chuẩn bị bộ sưu tập nổi bật...' : 'Chưa có sản phẩm nổi bật theo danh mục.'}</p>

    const active = items[currentIndex]
    const product = active.product
    const images = Array.isArray(product.images) ? product.images : []
    const image = images.find(item => item?.is_primary)?.image_url || images[0]?.image_url
    const price = Number(product.sale_price ?? product.base_price ?? 0)
    const change = index => setActiveIndex((index + items.length) % items.length)

    return (
        <div
            className="home-featured-showcase"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
        >
            <div ref={tabsRef} className="home-featured-tabs has-sliding-indicator" role="tablist" aria-label="Danh mục nổi bật">
                <span
                    className={`home-featured-tab-indicator${indicator.ready ? ' is-ready' : ''}`}
                    style={{ transform: `translateX(${indicator.left}px)`, width: `${indicator.width}px` }}
                    aria-hidden="true"
                />
                {items.map((item, index) => (
                    <button
                        type="button"
                        role="tab"
                        aria-selected={index === currentIndex}
                        className={`home-featured-tab${index === currentIndex ? ' is-active' : ''}`}
                        key={item.id ?? item.name}
                        onMouseEnter={() => change(index)}
                        onFocus={() => change(index)}
                        onClick={() => change(index)}
                    >
                        <span>{item.name}</span>
                        <small>{String(index + 1).padStart(2, '0')}</small>
                    </button>
                ))}
            </div>

            <div className="home-featured-panel" key={currentIndex}>
                <div className="home-featured-copy">
                    <p className="home-featured-eyebrow">{active.name}</p>
                    <span className="home-featured-number">
                        {String(currentIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
                    </span>
                    <h3>{product.name}</h3>
                    <p className="home-featured-description">
                        Một thiết kế được chọn lọc từ danh mục {active.name}, mang tinh thần thanh lịch và dễ ứng dụng mỗi ngày.
                    </p>
                    <div className="home-featured-price">
                        <strong>{new Intl.NumberFormat('vi-VN').format(price)}đ</strong>
                        {product.sale_price != null && Number(product.sale_price) < Number(product.base_price) ? (
                            <del>{new Intl.NumberFormat('vi-VN').format(product.base_price)}đ</del>
                        ) : null}
                    </div>
                    <div className="home-featured-actions">
                        <button
                            type="button"
                            className="home-featured-primary"
                            onClick={() => onSelectProduct(product.product_id ?? product.id)}
                        >
                            Xem chi tiết <i className="fa-solid fa-arrow-right" />
                        </button>
                        <button
                            type="button"
                            className="home-featured-secondary"
                            onClick={() => onNavigate('store', active.id ? { category_id: active.id } : { keyword: active.name })}
                        >
                            Khám phá danh mục
                        </button>
                    </div>
                </div>

                <button
                    ref={imageRef}
                    type="button"
                    className="home-featured-image is-tiltable"
                    onMouseMove={handleImageMove}
                    onMouseLeave={handleImageLeave}
                    onClick={() => onSelectProduct(product.product_id ?? product.id)}
                    aria-label={`Xem ${product.name}`}
                >
                    {image ? <img src={resolveMediaUrl(image)} alt={product.name} /> : <span>FOURY</span>}
                    <span className="home-featured-image-tag">Nổi bật · {active.name}</span>
                </button>

                <button
                    type="button"
                    className="home-featured-arrow home-featured-arrow-prev"
                    onClick={() => change(currentIndex - 1)}
                    aria-label="Danh mục trước"
                >
                    <i className="fa-solid fa-chevron-left" />
                </button>
                <button
                    type="button"
                    className="home-featured-arrow home-featured-arrow-next"
                    onClick={() => change(currentIndex + 1)}
                    aria-label="Danh mục tiếp theo"
                >
                    <i className="fa-solid fa-chevron-right" />
                </button>
            </div>
        </div>
    )
}

function HomeMarquee() {
    const items = [
        'FOURY COLLECTION',
        'LESS DRAMA, MORE FASHION',
        'DESIGNED FOR YOUR EVERYDAY',
        'TIMELESS SILHOUETTES',
        'EFFORTLESS ELEGANCE',
    ]

    return (
        <div className="home-marquee" aria-hidden="true">
            <div className="home-marquee-track">
                {[...items, ...items].map((text, index) => (
                    <span key={`${text}-${index}`} className="home-marquee-item">
                        {text}
                        <span className="home-marquee-dot" />
                    </span>
                ))}
            </div>
        </div>
    )
}

const faqItems = [
    {
        question: 'Làm thế nào để đặt hàng tại Foury?',
        answer: 'Bạn chọn sản phẩm, lựa chọn phân loại và số lượng, sau đó thêm vào giỏ hàng. Tiếp tục đến thanh toán để chọn địa chỉ nhận hàng và phương thức thanh toán phù hợp.',
    },
    {
        question: 'Foury hỗ trợ những phương thức thanh toán nào?',
        answer: 'Các phương thức thanh toán đang khả dụng sẽ được hiển thị tại bước thanh toán. Bạn có thể kiểm tra và chọn phương thức phù hợp trước khi xác nhận đơn hàng.',
    },
    {
        question: 'Tôi có thể theo dõi trạng thái đơn hàng ở đâu?',
        answer: 'Đăng nhập tài khoản Foury, mở mục đơn hàng để xem trạng thái xử lý, vận chuyển và thông tin chi tiết của từng đơn.',
    },
    {
        question: 'Chính sách đổi trả của Foury như thế nào?',
        answer: 'Bạn có thể gửi yêu cầu đổi trả trong thời hạn và điều kiện được nêu tại chính sách đổi trả của Foury. Vui lòng vào chi tiết đơn hàng để gửi yêu cầu và theo dõi tiến trình.',
    },
    {
        question: 'Làm sao để liên hệ hỗ trợ?',
        answer: 'Bạn có thể sử dụng khung chat hỗ trợ trên website hoặc thông tin liên hệ ở chân trang để gửi câu hỏi cho Foury.',
    },
]

function HomeFaq() {
    const [openIndex, setOpenIndex] = useState(0)

    return (
        <section id="home-faq" className="home-faq-section page-container">
            <div className="home-faq-intro">
                <h2>Có thể bạn đang <em>thắc mắc.</em></h2>
                <p>Một vài câu trả lời nhanh để trải nghiệm mua sắm tại Foury dễ dàng hơn.</p>
            </div>
            <div className="home-faq-list">
                {faqItems.map((item, index) => {
                    const isOpen = openIndex === index
                    return (
                        <article className={`home-faq-item${isOpen ? ' is-open' : ''}`} key={item.question}>
                            <button
                                type="button"
                                className="home-faq-question"
                                aria-expanded={isOpen}
                                onClick={() => setOpenIndex(isOpen ? -1 : index)}
                            >
                                <span>
                                    <small>{String(index + 1).padStart(2, '0')}</small>
                                    {item.question}
                                </span>
                                <i className={`fa-solid ${isOpen ? 'fa-minus' : 'fa-plus'}`} aria-hidden="true" />
                            </button>
                            <div className="home-faq-answer-wrap" aria-hidden={!isOpen}>
                                <div className="home-faq-answer"><p>{item.answer}</p></div>
                            </div>
                        </article>
                    )
                })}
            </div>
        </section>
    )
}

export default function Home({ onSelectProduct, onNavigate }) {
    const [categories, setCategories] = useState([])
    const [products, setProducts] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        const sections = document.querySelectorAll('.home-reveal')
        if (!sections.length) return undefined

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            sections.forEach(section => section.classList.add('is-revealed'))
            return undefined
        }

        const pendingTimers = new Map()
        const revealedSections = new WeakSet()

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                const section = entry.target

                if (entry.isIntersecting) {
                    if (revealedSections.has(section) || pendingTimers.has(section)) return

                    const timer = window.setTimeout(() => {
                        section.classList.add('is-revealed')
                        revealedSections.add(section)
                        pendingTimers.delete(section)
                        observer.unobserve(section)
                    }, 1000)

                    pendingTimers.set(section, timer)
                    return
                }

                const timer = pendingTimers.get(section)
                if (timer) {
                    window.clearTimeout(timer)
                    pendingTimers.delete(section)
                }
            })
        }, {
            threshold: 0.12,
            rootMargin: '0px 0px -70px 0px',
        })

        sections.forEach(section => observer.observe(section))
        return () => {
            observer.disconnect()
            pendingTimers.forEach(timer => window.clearTimeout(timer))
            pendingTimers.clear()
        }
    }, [])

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
                    limit: 32,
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

    const displayedCategories = categories
        .filter(category => {
            const name = normalizeCategoryName(category.name)
            return !name.includes('phu kien') && !name.includes('accessor')
        })
        .slice(0, 4)

    const fallbackCategories = [
        { name: 'Áo' },
        { name: 'Quần' },
        { name: 'Chân váy' },
        { name: 'Đầm - Váy liền' },
    ]

    const categoryItems = displayedCategories.length ? displayedCategories : fallbackCategories

    return (
        <main className="home-page">
            <HomeScrollProgress />
            <HomeSectionNav />

            <section
                id="home-featured"
                className="section-block page-container home-featured-section home-reveal"
            >
                <div className="section-heading home-editorial-heading">
                    <div>
                        <h2>Sản phẩm <em>nổi bật.</em></h2>
                        <p className="home-section-description">
                            Một thiết kế được chọn lọc từ mỗi danh mục, dành cho cảm hứng phong cách mỗi ngày.
                        </p>
                    </div>
                </div>
                <FeaturedCategories
                    categories={categoryItems}
                    products={products}
                    loading={loading}
                    onSelectProduct={onSelectProduct}
                    onNavigate={onNavigate}
                />
            </section>

            <HomeMarquee />

            <section
                id="home-newest"
                className="section-block page-container home-newest-section home-reveal"
            >
                <div className="section-heading">
                    <div>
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
                        {products.slice(0, 8).map(product => (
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

            <section
                id="home-about"
                className="home-about-section page-container home-reveal"
            >
                <div className="home-about-copy">
                    <h2>Less drama,<br /><em>More fashion.</em></h2>
                    <p>
                        Foury tin rằng phong cách đẹp bắt đầu từ những lựa chọn vừa vặn với chính bạn.
                        Tinh giản trong thiết kế, chỉn chu trong từng chi tiết và tự tin trong mọi khoảnh khắc.
                    </p>
                    <button className="home-about-link" onClick={() => onNavigate('blog')}>
                        Khám phá câu chuyện Foury <i className="fa-solid fa-arrow-right" />
                    </button>
                </div>
                <div className="home-about-art">
                    <span className="home-about-art-word">FOURY</span>
                    <span className="home-about-art-note">Designed for your everyday.</span>
                </div>
            </section>

            <div className="home-reveal">
                <HomeFaq />
            </div>
        </main>
    )
}
