import { useState } from 'react'
import { resolveMediaUrl } from '../../services/apiClient.js'

const navGroups = [
  {
    label: 'TỔNG QUAN',
    items: [{ id: 'dashboard', label: 'Tổng quan', icon: '⌂' }],
  },
  {
    label: 'QUẢN LÝ CỬA HÀNG',
    items: [
      { id: 'products', label: 'Sản phẩm', icon: '▦' },
      { id: 'categories', label: 'Danh mục', icon: '▤' },
      { id: 'users', label: 'Người dùng', icon: '♙' },
      { id: 'orders', label: 'Đơn hàng', icon: '▣' },
      { id: 'returns', label: 'Hoàn trả', icon: '↺' },
      { id: 'vouchers', label: 'Mã giảm giá', icon: '◈' },
    ],
  },
  {
    label: 'NỘI DUNG',
    items: [
      { id: 'blog', label: 'Bài viết', icon: '▧' },
      { id: 'reviews', label: 'Đánh giá', icon: '☆' },
    ],
  },
  {
    label: 'HỆ THỐNG',
    items: [
      { id: 'logs', label: 'Nhật ký hoạt động', icon: '≡' },
      { id: 'settings', label: 'Cài đặt', icon: '⚙' },
    ],
  },
]

export default function AdminLayout({ activePage, onNavigate, pageTitle, onLogout, user, children }) {
  const [mobileOpen, setMobileOpen] = useState(false)

  const displayName = user?.full_name || 'Quản trị viên'
  const avatarFallback = (user?.full_name || user?.email || 'A').charAt(0).toUpperCase()
  const adminAvatarSrc = user?.avatar_url
    ? resolveMediaUrl(user.avatar_url)
    : '/images/default-admin-avatar.png'

  return (
    <div className="solea-admin">
      {mobileOpen && (
        <button
          className="admin-scrim"
          aria-label="Đóng menu"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`admin-sidebar ${mobileOpen ? 'is-open' : ''}`}>
        <div className="admin-brand">
          <img className="admin-brand-logo" src="/images/logo/logo.png" alt="Foury" />
          <span>
            <strong>Foury</strong>
            <small>ADMINISTRATION</small>
          </span>
        </div>

        <div className="admin-store-chip">
          <span className="admin-store-dot" />
          Cổng quản trị nội bộ
        </div>

        <nav className="admin-nav">
          {navGroups.map((group) => (
            <section key={group.label} className="admin-nav-group">
              <p>{group.label}</p>
              {group.items.map((item) => {
                const isActive = activePage === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`admin-nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      onNavigate(item.id)
                      setMobileOpen(false)
                    }}
                  >
                    <span className="admin-nav-icon">{item.icon}</span>
                    <span>{item.label}</span>
                    {isActive && <span className="admin-nav-active-bar" />}
                  </button>
                )
              })}
            </section>
          ))}
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-help">
            <span>✦</span>
            <div>
              <b>Cần hỗ trợ kỹ thuật?</b>
              <small>Liên hệ đội ngũ phát triển Foury</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-mobile-menu"
            onClick={() => setMobileOpen(true)}
            aria-label="Mở menu"
          >
            ☰
          </button>

          <div className="admin-breadcrumb">
            Quản trị <span>/</span> <b>{pageTitle}</b>
          </div>

          <div className="admin-topbar-right">
            <span className="admin-live">
              <i /> Hệ thống hoạt động
            </span>

            <div className="admin-user">
              <div className="admin-avatar">
                <img
                  key={adminAvatarSrc}
                  src={adminAvatarSrc}
                  alt={displayName}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                    e.currentTarget.parentElement.textContent = avatarFallback
                  }}
                />
              </div>
              <div>
                <b>{displayName}</b>
                <small>Administrator</small>
              </div>
            </div>

            <button type="button" className="admin-logout" onClick={onLogout}>
              Đăng xuất
            </button>
          </div>
        </header>

        <div className="admin-content">{children}</div>

        <footer className="admin-footer">
          © {new Date().getFullYear()} Foury · Hệ thống quản trị nội bộ
        </footer>
      </main>
    </div>
  )
}
