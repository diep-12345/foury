import React from 'react'
import { LayoutDashboard, Package, ShoppingBag, Users, Tags, Ticket, FileText, Star, Settings, X } from 'lucide-react'

const navigation = [
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'products', label: 'Sản phẩm', icon: Package },
  { id: 'categories', label: 'Danh mục', icon: Tags },
  { id: 'users', label: 'Người dùng', icon: Users },
  { id: 'orders', label: 'Đơn hàng', icon: ShoppingBag },
  { id: 'vouchers', label: 'Mã giảm giá', icon: Ticket },
  { id: 'blog', label: 'Bài viết', icon: FileText },
  { id: 'reviews', label: 'Đánh giá', icon: Star },
  { id: 'settings', label: 'Cài đặt', icon: Settings },
]

export default function Sidebar({ sidebarOpen, setSidebarOpen, activePage, onNavigate }) {
  return <>
    {sidebarOpen && <button className="sidebar-overlay" aria-label="Đóng menu" onClick={() => setSidebarOpen(false)} />}
    <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark">S</div><div><h1>Soléa</h1><span>ADMINISTRATION</span></div><button className="mobile-close" aria-label="Đóng menu" onClick={() => setSidebarOpen(false)}><X size={20} /></button></div>
      <div className="sidebar-label">MENU CHÍNH</div>
      <nav className="sidebar-nav">{navigation.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={`nav-item ${activePage === id ? 'active' : ''}`} onClick={() => { onNavigate(id); setSidebarOpen(false) }}><Icon size={19} strokeWidth={1.8} /><span>{label}</span></button>)}</nav>
      <div className="sidebar-bottom"><div className="admin-profile"><div className="profile-avatar">S</div><div><strong>Soléa Admin</strong><span>Quản trị viên</span></div></div></div>
    </aside>
  </>
}
