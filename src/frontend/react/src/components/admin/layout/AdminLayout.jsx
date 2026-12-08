import React, { useState } from 'react'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'

export default function AdminLayout({ activePage, onNavigate, pageTitle, onLogout, children, user }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  return <div className="admin-layout">
    <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} activePage={activePage} onNavigate={onNavigate} />
    <main className="main-area"><Topbar pageTitle={pageTitle} onOpenSidebar={() => setSidebarOpen(true)} onLogout={onLogout} user={user} /><div className="content-area">{children}</div><footer className="admin-footer">© {new Date().getFullYear()} Soléa. Admin Dashboard.</footer></main>
  </div>
}
