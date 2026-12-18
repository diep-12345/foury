import { useEffect, useRef, useState } from 'react'
import ShopLayout from '../components/layout/ShopLayout.jsx'
import AuthModal from '../components/common/AuthModal.jsx'
import CartDrawer from '../components/shop/CartDrawer.jsx'
import ChatbotWidget from '../components/shop/ChatbotWidget.jsx'

import Home from '../pages/shop/Home.jsx'
import Store from '../pages/shop/Products.jsx'
import ProductDetail from '../pages/shop/ProductDetail.jsx'
import Profile from '../pages/shop/Profile.jsx'
import Blogs from '../pages/shop/Blogs.jsx'
import BlogDetail from '../pages/shop/BlogDetail.jsx'
import Checkout from '../pages/shop/Checkout.jsx'
import Addresses from '../pages/shop/Addresses.jsx'
import Orders from '../pages/shop/Orders.jsx'
import OrderDetail from '../pages/shop/OrderDetail.jsx'
import Returns from '../pages/shop/Returns.jsx'
import Favorites from '../pages/shop/Favorites.jsx'

import AdminRoutes from './AdminRoutes'

import { verifyEmail } from '../services/authService.js'
import { useAuth } from '../contexts/AuthContext.jsx'

export default function App() {
  const [page, setPage] = useState('home')
  const [productId, setProductId] = useState(null)
  const [blogId, setBlogId] = useState(null)
  const [orderId, setOrderId] = useState(null)

  const [storeFilters, setStoreFilters] = useState({})

  const [authOpen, setAuthOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [notice, setNotice] = useState('')

  const verifyCalled = useRef(false)

  const { user, isAdmin } = useAuth()

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token')

    if (!token || verifyCalled.current) return
    verifyCalled.current = true

    verifyEmail(token)
      .then(() => {
        setNotice('Email đã được xác nhận thành công. Bạn có thể đăng nhập.')
      })
      .catch((error) => {
        setNotice(error.message)
      })
      .finally(() => {
        window.history.replaceState({}, '', window.location.pathname)
      })
  }, [])

  function navigate(target, filters = {}) {
    setPage(target)

    if (target === 'store') {
      setStoreFilters(filters)
    }

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  function openProduct(id) {
    setProductId(id)
    setPage('detail')

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  function openBlog(id) {
    setBlogId(id)
    setPage('blog-detail')

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  function backToBlogs() {
    setPage('blog')

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  function openCheckout() {
    setCartOpen(false)
    setPage('checkout')

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  function backToCart() {
    setCartOpen(true)
  }

  let content

  if (page === 'store') {
    content = (
      <Store
        key={JSON.stringify(storeFilters)}
        initialFilters={storeFilters}
        onSelectProduct={openProduct}
      />
    )
  } else if (page === 'detail' && productId) {
    content = (
      <ProductDetail
        productId={productId}
        onBack={() => navigate('store')}
        onOpenCart={() => setCartOpen(true)}
      />
    )
  } else if (page === 'profile' && user) {
    content = <Profile onNavigate={navigate} />
  } else if (page === 'addresses') {
    content = <Addresses onBack={() => navigate('profile')} />
  } else if (page === 'orders') {
    content = <Orders onBack={() => navigate('profile')} onOpenOrder={(id) => { setOrderId(id); setPage('order-detail') }} />
  } else if (page === 'order-detail' && orderId) {
    content = <OrderDetail orderId={orderId} onBack={() => navigate('orders')} />
  } else if (page === 'returns') {
    content = <Returns onBack={() => navigate('profile')} />
  } else if (page === 'favorites') {
    content = <Favorites onSelectProduct={openProduct} />
  } else if (page === 'admin' && isAdmin) {
    content = <AdminRoutes />
  } else if (page === 'blog-detail' && blogId) {
    content = (
      <BlogDetail
        blogId={blogId}
        onBack={backToBlogs}
      />
    )
  } else if (page === 'blog') {
    content = (
      <Blogs
        onOpenBlog={openBlog}
      />
    )
  } else if (page === 'checkout') {
    content = (
      <Checkout
        onBack={backToCart}
        onOpenAuth={() => setAuthOpen(true)}
      />
    )
  } else {
    content = (
      <Home
        onSelectProduct={openProduct}
        onNavigate={navigate}
      />
    )
  }

  return (
    <>
      <ShopLayout
        page={page}
        onNavigate={navigate}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenCart={() => setCartOpen(true)}
      >
        {notice && (
          <div className="global-notice">
            <span>{notice}</span>

            <button onClick={() => setNotice('')}>
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}

        {page === 'profile' && !user ? (
          <main className="page-container">
            <div className="empty-state">
              <h2>Bạn chưa đăng nhập</h2>
              <p>Đăng nhập để xem thông tin tài khoản.</p>

              <button
                className="primary-button"
                onClick={() => setAuthOpen(true)}
              >
                Đăng nhập
              </button>
            </div>
          </main>
        ) : page === 'admin' && !isAdmin ? (
          <main className="page-container">
            <div className="empty-state">
              <h2>Bạn không có quyền truy cập</h2>

              <button
                className="secondary-button"
                onClick={() => navigate('home')}
              >
                Về trang chủ
              </button>
            </div>
          </main>
        ) : (
          content
        )}
      </ShopLayout>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
      />

      <CartDrawer
  isOpen={cartOpen}
  onClose={() => setCartOpen(false)}
  onCheckout={openCheckout}
/>

      <ChatbotWidget />
    </>
  )
}
