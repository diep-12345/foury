import { useEffect, useState } from 'react'
import Header from './components/Header'
import Home from './pages/Home'
import Store from './pages/Store'
import Footer from './components/Footer'
import Chatbot from './components/Chatbot'
import Cart from './components/Cart'
import ProductDetail from './components/ProductDetail'
import AuthModal from './components/AuthModal'
import Profile from './pages/Profile'
import './App.css'

function App() {
  const [currentPage, setCurrentPage] = useState('home')

  const [cartItems, setCartItems] = useState(() => {
    try {
      const savedCart = localStorage.getItem('solea-cart')
      return savedCart ? JSON.parse(savedCart) : []
    } catch {
      return []
    }
  })

  const [favorites, setFavorites] = useState(() => {
    try {
      const savedFavorites = localStorage.getItem('solea-favorites')
      return savedFavorites ? JSON.parse(savedFavorites) : []
    } catch {
      return []
    }
  })

  const [orders, setOrders] = useState(() => {
    try {
      const savedOrders = localStorage.getItem('solea-orders')
      return savedOrders ? JSON.parse(savedOrders) : []
    } catch {
      return []
    }
  })

  const [storeFilters, setStoreFilters] = useState({})

  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('solea-user')
      return savedUser ? JSON.parse(savedUser) : null
    } catch {
      return null
    }
  })

  const [isCartOpen, setIsCartOpen] = useState(false)
  const [isAuthOpen, setIsAuthOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)

  useEffect(() => {
    localStorage.setItem('solea-cart', JSON.stringify(cartItems))
  }, [cartItems])

  useEffect(() => {
    localStorage.setItem('solea-favorites', JSON.stringify(favorites))
  }, [favorites])

  useEffect(() => {
    localStorage.setItem('solea-orders', JSON.stringify(orders))
  }, [orders])

  useEffect(() => {
    if (user) {
      localStorage.setItem('solea-user', JSON.stringify(user))
    } else {
      localStorage.removeItem('solea-user')
    }
  }, [user])

  const cartCount = cartItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  )

  const handleNavigate = (page) => {
    if (page === 'profile' && !user) {
      setIsAuthOpen(true)
      return
    }

    if (page === 'store') {
      setStoreFilters({})
    }

    setSelectedProduct(null)
    setCurrentPage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleAddToCart = (product) => {
    setCartItems((prevItems) => {
      const existingItem = prevItems.find(
        (item) => item.id === product.id
      )

      if (existingItem) {
        return prevItems.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      }

      return [...prevItems, { ...product, quantity: 1 }]
    })

    setIsCartOpen(true)
  }

  const handleChangeQuantity = (productId, change) => {
    setCartItems((prevItems) =>
      prevItems
        .map((item) =>
          item.id === productId
            ? { ...item, quantity: item.quantity + change }
            : item
        )
        .filter((item) => item.quantity > 0)
    )
  }

  const handleRemoveFromCart = (productId) => {
    setCartItems((prevItems) =>
      prevItems.filter((item) => item.id !== productId)
    )
  }

  const handleCheckout = (order) => {
    if (!order || !Array.isArray(order.items) || order.items.length === 0) {
      return
    }

    setOrders((prevOrders) => [order, ...prevOrders])
    setCartItems([])
    alert('Đặt hàng thành công! Cảm ơn bạn đã mua sắm tại Soléa.')
  }

  const handleOpenProduct = (product) => {
    setSelectedProduct(product)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleBackToStore = () => {
    setSelectedProduct(null)
  }

  const handleToggleFavorite = (product) => {
    setFavorites((prevFavorites) => {
      const isFavorite = prevFavorites.some(
        (item) => item.id === product.id
      )

      if (isFavorite) {
        return prevFavorites.filter(
          (item) => item.id !== product.id
        )
      }

      return [...prevFavorites, product]
    })
  }

  const handleLogin = (userData) => {
    setUser((prevUser) => ({
      ...prevUser,
      ...userData,
    }))

    setIsAuthOpen(false)
    alert(`Chào mừng ${userData.name} đến với Soléa!`)
  }

  const handleUpdateUser = (userData) => {
    setUser(userData)
  }

  const handleLogout = () => {
    setUser(null)
    setCurrentPage('home')
    setSelectedProduct(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openStoreWithFilter = (filters) => {
    setStoreFilters(filters)
    setSelectedProduct(null)
    setCurrentPage('store')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleFilterCategory = (category) => {
    if (category === 'Sale') {
      openStoreWithFilter({})
      return
    }

    openStoreWithFilter({ category })
  }

  const handleFilterSeason = (season) => {
    openStoreWithFilter({ season })
  }

  const handleSelectTheme = (theme) => {
    openStoreWithFilter({ theme })
  }

  return (
    <>
      <Header
        onNavigate={handleNavigate}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenLogin={() => setIsAuthOpen(true)}
        user={user}
        cartCount={cartCount}
      />

      {currentPage === 'home' && (
        <Home
          onNavigate={handleNavigate}
          onFilterCategory={handleFilterCategory}
          onFilterSeason={handleFilterSeason}
          onSelectTheme={handleSelectTheme}
        />
      )}

      {currentPage === 'store' && (
        selectedProduct ? (
          <ProductDetail
            product={selectedProduct}
            onBack={handleBackToStore}
            onAddToCart={handleAddToCart}
          />
        ) : (
          <Store
            onAddToCart={handleAddToCart}
            onOpenProduct={handleOpenProduct}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            initialFilters={storeFilters}
          />
        )
      )}

      {currentPage === 'profile' && (
        <Profile
          user={user}
          onUpdateUser={handleUpdateUser}
          onLogout={handleLogout}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          onAddToCart={handleAddToCart}
          orders={orders}
          onOpenProduct={(product) => {
            setSelectedProduct(product)
            setCurrentPage('store')
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        />
      )}

      {currentPage === 'blog' && (
        <main className="min-h-screen bg-[#fffaf8] p-10 text-center">
          <h1 className="text-2xl text-[#563b32]">
            Blog Soléa
          </h1>
          <p className="text-sm text-gray-400 mt-2">
            Trang Blog sẽ được hoàn thiện sau.
          </p>
        </main>
      )}

      <Footer />
      <Chatbot />

      {isCartOpen && (
        <Cart
          items={cartItems}
          onClose={() => setIsCartOpen(false)}
          onChangeQuantity={handleChangeQuantity}
          onRemove={handleRemoveFromCart}
          onCheckout={handleCheckout}
        />
      )}

      {isAuthOpen && (
        <AuthModal
          onClose={() => setIsAuthOpen(false)}
          onLogin={handleLogin}
        />
      )}
    </>
  )
}

export default App
