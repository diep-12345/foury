import { useState } from 'react'

const navGroups = [
  { label: 'TỔNG QUAN', items: [{ id: 'dashboard', label: 'Tổng quan', icon: '⌂' }] },
  { label: 'QUẢN LÝ CỬA HÀNG', items: [
    { id: 'products', label: 'Sản phẩm', icon: '▦' },
    { id: 'categories', label: 'Danh mục', icon: '▤' },
    { id: 'users', label: 'Người dùng', icon: '♙' },
    { id: 'orders', label: 'Đơn hàng', icon: '▣' },
    { id: 'returns', label: 'Hoàn trả', icon: '↺' },
  ] },
  { label: 'NỘI DUNG', items: [
    { id: 'blog', label: 'Bài viết', icon: '▧' },
    { id: 'reviews', label: 'Đánh giá', icon: '☆' },
  ] },
  { label: 'HỆ THỐNG', items: [
    { id: 'logs', label: 'Nhật ký hoạt động', icon: '≡' },
  ] },
]

export default function AdminLayout({ activePage, onNavigate, pageTitle, onLogout, user, children }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  return (
    <div className="solea-admin">
      {mobileOpen && <button className="admin-scrim" aria-label="Đóng menu" onClick={() => setMobileOpen(false)} />}
      <aside className={`admin-sidebar ${mobileOpen ? 'is-open' : ''}`}>
        <div className="admin-brand"><span className="admin-brand-mark">S</span><span><strong>soléa</strong><small>ADMINISTRATION</small></span></div>
        <div className="admin-store-chip"><span className="admin-store-dot" /> Cửa hàng Soléa <span>⌄</span></div>
        <nav className="admin-nav">
          {navGroups.map((group) => (
            <section key={group.label} className="admin-nav-group">
              <p>{group.label}</p>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  className={`admin-nav-item ${activePage === item.id ? 'active' : ''}`}
                  onClick={() => { onNavigate(item.id); setMobileOpen(false) }}
                >
                  <span className="admin-nav-icon">{item.icon}</span>{item.label}{activePage === item.id && <i />}
                </button>
              ))}
            </section>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-help"><span>✦</span><div><b>Cần hỗ trợ?</b><small>Liên hệ nhóm phát triển</small></div></div>
          <button className="admin-back-shop" onClick={() => window.location.assign('/')}>← Quay lại cửa hàng</button>
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar">
          <button className="admin-mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Mở menu">☰</button>
          <div className="admin-breadcrumb">Quản trị <span>/</span> <b>{pageTitle}</b></div>
          <div className="admin-topbar-right">
            <span className="admin-live"><i /> Hệ thống hoạt động</span>
            <div className="admin-user">
              <div className="admin-avatar">{(user?.full_name || 'A').charAt(0).toUpperCase()}</div>
              <div><b>{user?.full_name || 'Quản trị viên'}</b><small>Administrator</small></div>
            </div>
            <button className="admin-logout" onClick={onLogout}>Đăng xuất</button>
          </div>
        </header>
        <div className="admin-content">{children}</div>
        <footer className="admin-footer">© {new Date().getFullYear()} Soléa · Hệ thống quản trị nội bộ</footer>
      </main>
    </div>
  )
}