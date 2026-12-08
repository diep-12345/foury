import React from 'react'
import { Bell, Menu, LogOut } from 'lucide-react'
export default function Topbar({ pageTitle, onOpenSidebar, onLogout, user }) {
  return <header className="topbar"><div className="topbar-left"><button className="menu-toggle" aria-label="Mở menu" onClick={onOpenSidebar}><Menu size={22} /></button><div className="breadcrumb"><span>Soléa</span><span>/</span><strong>{pageTitle}</strong></div></div><div className="topbar-right"><button className="icon-button" title="Thông báo" type="button"><Bell size={20} /></button><div className="topbar-divider" /><div className="topbar-user"><div className="profile-avatar">{(user?.full_name || 'A').charAt(0).toUpperCase()}</div><span>{user?.full_name || 'Admin'}</span></div><button className="icon-button" title="Đăng xuất" aria-label="Đăng xuất" type="button" onClick={onLogout}><LogOut size={19} /></button></div></header>
}
