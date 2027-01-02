
import { useEffect, useState } from 'react'
import { useAuth } from './hooks/useAuth.js'
import useShopNavigation from './hooks/useShopNavigation.js'
import useEmailVerification from './hooks/useEmailVerification.js'
import ShopLayout from './components/layout/ShopLayout.jsx'
import AppRoutes from './routes/AppRoutes.jsx'
import AdminRoutes from './routes/AdminRoutes.jsx'
import AuthModal from './components/common/AuthModal.jsx'
import ChatbotWidget from './components/shop/ChatbotWidget.jsx'
import Toast from './components/common/Toast.jsx'
import PageTransition from './components/common/PageTransition.jsx'
import './pages/shop/comments/BlogEditorial.css'
import TetIntro from './components/common/TetIntro.jsx'
import PetalClickEffect from './components/common/PetalClickEffect.jsx'
import HeartFireworksEffect from './components/common/HeartFireworksEffect.jsx'

export default function App() {
    const nav = useShopNavigation()
    const [notice, setNotice] = useEmailVerification()
    const [authOpen, setAuthOpen] = useState(false)
    const { isAuthenticated, isAdmin } = useAuth()

    useEffect(() => {
        if (isAdmin && nav.page !== 'admin') {
            nav.navigate('admin')
        }
    }, [isAdmin, nav.page, nav.navigate])

    function openAuth() {
        setAuthOpen(true)
    }

    useEffect(() => {
        function handleOpenAuth() {
            setAuthOpen(true)
        }

        window.addEventListener('foury:open-auth', handleOpenAuth)

        return () => {
            window.removeEventListener('foury:open-auth', handleOpenAuth)
        }
    }, [])

    function handleOpenCart() {
        if (isAdmin) {
            nav.navigate('admin')
            return
        }

        if (!isAuthenticated) {
            setNotice('Vui lòng đăng nhập để truy cập giỏ hàng.')
            setAuthOpen(true)
            return
        }

        nav.navigate('cart')
    }

    if (isAdmin) {
        return (
            <>
                <Toast message={notice} onDismiss={() => setNotice('')} />
                <AdminRoutes />
                <AuthModal
                    open={authOpen}
                    onClose={() => setAuthOpen(false)}
                />
            </>
        )
    }

    const transitionKey = `${nav.page}:${nav.productId ?? ''}:${nav.blogId ?? ''}:${nav.orderId ?? ''}`

    return (
        <>
            <PetalClickEffect />
            <HeartFireworksEffect />
            <TetIntro />

            <ShopLayout
                page={nav.page}
                onNavigate={nav.navigate}
                onOpenAuth={openAuth}
                onOpenCart={handleOpenCart}
            >
                <Toast
                    message={notice}
                    onDismiss={() => setNotice('')}
                />

                <PageTransition transitionKey={transitionKey}>
                    <AppRoutes
                        {...nav}
                        onOpenAuth={openAuth}
                        onOpenCart={handleOpenCart}
                        onOpenCheckout={() => nav.navigate('checkout')}
                        onBackToCart={handleOpenCart}
                    />
                </PageTransition>
            </ShopLayout>

            <AuthModal
                open={authOpen}
                onClose={() => setAuthOpen(false)}
            />

            <ChatbotWidget />
        </>
    )
}
