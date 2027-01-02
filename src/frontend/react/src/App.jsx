import { useEffect, useState } from 'react'
import { useAuth } from './hooks/useAuth.js'
import useShopNavigation from './hooks/useShopNavigation.js'
import useEmailVerification from './hooks/useEmailVerification.js'
import ShopLayout from './components/layout/ShopLayout.jsx'
import AppRoutes from './routes/AppRoutes.jsx'
import AuthModal from './components/common/AuthModal.jsx'
import ChatbotWidget from './components/shop/ChatbotWidget.jsx'
import Toast from './components/common/Toast.jsx'
import './pages/shop/comments/BlogEditorial.css'
import TetIntro from './components/common/TetIntro.jsx'
import PetalClickEffect from './components/common/PetalClickEffect.jsx'
import HeartFireworksEffect from './components/common/HeartFireworksEffect.jsx'

export default function App() {
    const nav = useShopNavigation()
    const [notice, setNotice] = useEmailVerification()
    const [authOpen, setAuthOpen] = useState(false)
    const { isAuthenticated } = useAuth()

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
        if (!isAuthenticated) {
            setNotice('Vui lòng đăng nhập để truy cập giỏ hàng.')
            setAuthOpen(true)
            return
        }

        nav.navigate('cart')
    }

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

                <AppRoutes
                    {...nav}
                    onOpenAuth={openAuth}
                    onOpenCart={handleOpenCart}
                    onOpenCheckout={() => nav.navigate('checkout')}
                    onBackToCart={handleOpenCart}
                />
            </ShopLayout>

            <AuthModal
                open={authOpen}
                onClose={() => setAuthOpen(false)}
            />

            <ChatbotWidget />
        </>
    )
}