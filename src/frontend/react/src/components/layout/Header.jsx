
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../../hooks/useAuth.js'
import { useCart } from '../../hooks/useCart.js'
import '../../styles/animation/CartAnimation.css'
import { resolveMediaUrl } from '../../services/apiClient.js'
import CherryBlossom from '../common/CherryBlossom.jsx'

export default function Header({ page, onNavigate, onOpenAuth, onOpenCart }) {
    const [menuOpen, setMenuOpen] = useState(false)
    const { user, isAdmin, logout } = useAuth()
    const { count } = useCart()

    const cartButtonRef = useRef(null)
    const timerRefs = useRef([])
    const [flyingItems, setFlyingItems] = useState([])
    const [cartBump, setCartBump] = useState(false)

    const go = (target) => {
        onNavigate(target)
        setMenuOpen(false)
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    async function handleLogout() {
        await logout()
        go('home')
    }

    useEffect(() => {
        function handleFlyToCart(event) {
            const { image, startX, startY, sourceRect } = event.detail || {}
            const cartButton = cartButtonRef.current

            if (!image || !cartButton) return

            const target = cartButton.getBoundingClientRect()

            const endX = target.left + target.width / 2
            const endY = target.top + target.height / 2

            const deltaX = endX - startX
            const deltaY = endY - startY

            const id = `${Date.now()}-${Math.random()}`

            setFlyingItems((previous) => [
                ...previous,
                {
                    id,
                    image,
                    startX,
                    startY,
                    deltaX,
                    deltaY,
                    sourceRect: sourceRect || null,
                    midX: deltaX * 0.35,
                    midY: deltaY * 0.35 - 65,
                    lateX: deltaX * 0.75,
                    lateY: deltaY * 0.75 - 25,
                },
            ])

            setCartBump(true)

            const removeTimer = window.setTimeout(() => {
                setFlyingItems((previous) =>
                    previous.filter((item) => item.id !== id)
                )
            }, 1250)

            const bumpTimer = window.setTimeout(() => {
                setCartBump(false)
            }, 650)

            timerRefs.current.push(removeTimer, bumpTimer)
        }

        window.addEventListener(
            'foury:add-to-cart-animation',
            handleFlyToCart
        )

        return () => {
            window.removeEventListener(
                'foury:add-to-cart-animation',
                handleFlyToCart
            )

            timerRefs.current.forEach((timer) => window.clearTimeout(timer))
            timerRefs.current = []
        }
    }, [])

    const flyingLayer = (
        <>
            {flyingItems.map((item) => (
                <img
                    key={item.id}
                    src={item.image}
                    alt=""
                    className="foury-flying-product"
                    onAnimationEnd={() => {
                        setFlyingItems((previous) =>
                            previous.filter((current) => current.id !== item.id)
                        )
                    }}
                    onError={() => {
                        setFlyingItems((previous) =>
                            previous.filter((current) => current.id !== item.id)
                        )
                    }}
                    ref={(node) => {
                        if (!node || node.dataset.animated) return
                        node.dataset.animated = 'true'

                        const midX = item.deltaX * 0.38
                        const midY = item.deltaY * 0.38 - 90
                        const lateX = item.deltaX * 0.78
                        const lateY = item.deltaY * 0.78 - 35

                        node.animate([
                            {
                                transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)',
                                opacity: 1,
                                offset: 0,
                            },
                            {
                                transform: `translate3d(${midX}px, ${midY}px, 0) scale(.82) rotate(-4deg)`,
                                opacity: 1,
                                offset: .42,
                            },
                            {
                                transform: `translate3d(${lateX}px, ${lateY}px, 0) scale(.62) rotate(3deg)`,
                                opacity: .9,
                                offset: .78,
                            },
                            {
                                transform: `translate3d(${item.deltaX}px, ${item.deltaY}px, 0) scale(.16) rotate(6deg)`,
                                opacity: 0,
                                offset: 1,
                            },
                        ], {
                            duration: 1100,
                            easing: 'cubic-bezier(.25,.46,.45,.94)',
                            fill: 'forwards',
                        })
                    }}
                    style={{
                        left: `${item.startX - 36}px`,
                        top: `${item.startY - 48}px`,
                        width: '72px',
                        height: '96px',
                    }}
                />
            ))}
        </>
    )

    return (
        <>
            <header className="site-header">
                <CherryBlossom />

                <div className="header-inner">
                    <button
                        className="brand"
                        onClick={() => go('home')}
                        aria-label="Về trang chủ"
                    >
                        <img src="/images/logo/logo.png" alt="" />
                        <span>Foury</span>
                    </button>

                    <button
                        className="mobile-menu"
                        onClick={() => setMenuOpen((value) => !value)}
                        aria-label="Mở menu"
                    >
                        <i className={`fa-solid ${menuOpen ? 'fa-xmark' : 'fa-bars'}`} />
                    </button>

                    <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`}>
                        <button
                            className={page === 'home' ? 'active' : ''}
                            onClick={() => go('home')}
                        >
                            Trang chủ
                        </button>

                        <button
                            className={page === 'store' || page === 'detail' ? 'active' : ''}
                            onClick={() => go('store')}
                        >
                            Cửa hàng
                        </button>

                        <button
                            className={page === 'blog' ? 'active' : ''}
                            onClick={() => go('blog')}
                        >
                            Blog
                        </button>

                        {isAdmin && (
                            <button
                                className={page === 'admin' ? 'active' : ''}
                                onClick={() => go('admin')}
                            >
                                Quản trị
                            </button>
                        )}
                    </nav>

                    <div className="header-actions">
                        <button
                            ref={cartButtonRef}
                            className={`icon-button cart-trigger ${
                                cartBump ? 'foury-cart-bump' : ''
                            }`}
                            onClick={onOpenCart}
                            aria-label="Mở giỏ hàng"
                        >
                            <i className="fa-solid fa-bag-shopping" />
                            <span className="cart-count">{count}</span>
                        </button>

                        {user ? (
                            <div className="account-actions">
                                <button
                                    className="profile-pill"
                                    onClick={() => go('profile')}
                                >
                                    <span className="avatar-small">
                                        {user.avatar_url ? (
                                            <img
                                                src={resolveMediaUrl(user.avatar_url)}
                                                alt={user.full_name || 'Ảnh đại diện'}
                                            />
                                        ) : (
                                            <i className="fa-regular fa-user" />
                                        )}
                                    </span>
                                    <span>{user.full_name || 'Tài khoản'}</span>
                                </button>

                                <button
                                    className="logout-link"
                                    onClick={handleLogout}
                                    title="Đăng xuất"
                                >
                                    <i className="fa-solid fa-arrow-right-from-bracket" />
                                </button>
                            </div>
                        ) : (
                            <button
                                className="login-button"
                                onClick={onOpenAuth}
                            >
                                <i className="fa-regular fa-user" />
                                <span>Đăng nhập</span>
                            </button>
                        )}
                    </div>
                </div>
            </header>

            {createPortal(flyingLayer, document.body)}
        </>
    )
}
