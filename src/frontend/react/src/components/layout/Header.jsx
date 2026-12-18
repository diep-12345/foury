// Thanh điều hướng chính của Soléa
import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { useCart } from '../../contexts/CartContext.jsx'

export default function Header({ page, onNavigate, onOpenAuth, onOpenCart }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, isAdmin, logout } = useAuth()
  const { count } = useCart()

  function go(target) {
    onNavigate(target)
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleLogout() {
    await logout()
    go('home')
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <button className="brand" onClick={() => go('home')} aria-label="Về trang chủ">
          <img src="/images/logo/logo.svg" alt="" />
          <span>Soléa</span>
        </button>
        <button className="mobile-menu" onClick={() => setMenuOpen((value) => !value)} aria-label="Mở menu">
          <i className={`fa-solid ${menuOpen ? 'fa-xmark' : 'fa-bars'}`} />
        </button>
        <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`}>
          <button className={page === 'home' ? 'active' : ''} onClick={() => go('home')}>Trang chủ</button>
          <button className={page === 'store' || page === 'detail' ? 'active' : ''} onClick={() => go('store')}>Cửa hàng</button>
          <button className={page === 'blog' ? 'active' : ''} onClick={() => go('blog')}>Blog</button>
          {isAdmin && <button className={page === 'admin' ? 'active' : ''} onClick={() => go('admin')}>Quản trị</button>}
        </nav>
        <div className="header-actions">
          <button className="icon-button cart-trigger" onClick={onOpenCart} aria-label="Mở giỏ hàng">
            <i className="fa-solid fa-bag-shopping" />
            <span className="cart-count">{count}</span>
          </button>
          {user ? (
            <div className="account-actions">
              <button className="profile-pill" onClick={() => go('profile')}>
                <span className="avatar-small"><i className="fa-regular fa-user" /></span>
                <span>{user.full_name || 'Tài khoản'}</span>
              </button>
              <button className="logout-link" onClick={handleLogout} title="Đăng xuất"><i className="fa-solid fa-arrow-right-from-bracket" /></button>
            </div>
          ) : (
            <button className="login-button" onClick={onOpenAuth}>
              <i className="fa-regular fa-user" /><span>Đăng nhập</span>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}