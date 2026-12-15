import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext.jsx'
import AdminLayout from '../components/admin/layout/AdminLayout.jsx'
import AdminDashboard from '../pages/admin/AdminDashboard.jsx'
import AdminProducts from '../pages/admin/AdminProducts.jsx'
import AdminUsers from '../pages/admin/AdminUsers.jsx'
import AdminCategories from '../pages/admin/AdminCategories.jsx'
import AdminOrders from '../pages/admin/AdminOrders.jsx'
import AdminReturns from '../pages/admin/AdminReturns.jsx'
import AdminBlogs from '../pages/admin/AdminBlogs.jsx'
import AdminReviews from '../pages/admin/AdminReviews.jsx'
import AdminLogs from '../pages/admin/AdminLogs.jsx'
import '../styles/admin.css'

const pages = {
  dashboard: { title: 'Tổng quan' },
  products: { title: 'Sản phẩm' },
  categories: { title: 'Danh mục' },
  users: { title: 'Người dùng' },
  orders: { title: 'Đơn hàng' },
  returns: { title: 'Hoàn trả' },
  blog: { title: 'Bài viết' },
  reviews: { title: 'Đánh giá' },
  logs: { title: 'Nhật ký hoạt động' },
}

export default function AdminRoutes() {
  const { user, isAdmin, logout, loading } = useAuth()
  const [activePage, setActivePage] = useState('dashboard')
  async function handleLogout() { await logout(); window.location.assign('/') }

  if (loading) return <main className="admin-access-state"><div className="admin-loading-mark">S</div><p>Đang kiểm tra quyền truy cập...</p></main>
  if (!isAdmin) return <main className="admin-access-state"><div className="admin-access-card"><span>!</span><h2>Bạn không có quyền truy cập</h2><p>Khu vực quản trị chỉ dành cho tài khoản có vai trò Admin.</p><button className="admin-primary-button" onClick={() => window.location.assign('/')}>Quay lại cửa hàng</button></div></main>

  let page
  switch (activePage) {
    case 'dashboard': page = <AdminDashboard onNavigate={setActivePage} />; break
    case 'products': page = <AdminProducts />; break
    case 'categories': page = <AdminCategories />; break
    case 'users': page = <AdminUsers />; break
    case 'orders': page = <AdminOrders />; break
    case 'returns': page = <AdminReturns />; break
    case 'blog': page = <AdminBlogs />; break
    case 'reviews': page = <AdminReviews />; break
    case 'logs': page = <AdminLogs />; break
    default: page = <AdminDashboard onNavigate={setActivePage} />
  }

  return (
    <AdminLayout
      activePage={activePage}
      onNavigate={setActivePage}
      pageTitle={pages[activePage].title}
      onLogout={handleLogout}
      user={user}
    >
      {page}
    </AdminLayout>
  )
}