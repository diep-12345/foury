import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext.jsx'
import AdminLayout from '../components/admin/AdminLayout.jsx'
import AdminDashboard from '../pages/admin/AdminDashboard.jsx'
import AdminProducts from '../pages/admin/AdminProducts.jsx'
import AdminCategories from '../pages/admin/AdminCategories.jsx'
import AdminUsers from '../pages/admin/AdminUsers.jsx'
import AdminOrders from '../pages/admin/AdminOrders.jsx'
import AdminReturns from '../pages/admin/AdminReturns.jsx'
import AdminBlogs from '../pages/admin/AdminBlogs.jsx'
import AdminReviews from '../pages/admin/AdminReviews.jsx'
import AdminLogs from '../pages/admin/AdminLogs.jsx'

const PAGE_TITLES = {
  dashboard: 'Tổng quan',
  products: 'Sản phẩm',
  categories: 'Danh mục',
  users: 'Người dùng',
  orders: 'Đơn hàng',
  returns: 'Hoàn trả',
  blog: 'Bài viết',
  reviews: 'Đánh giá',
  logs: 'Nhật ký hoạt động',
}

export default function AdminRoutes() {
  const { user, isAdmin, login, logout, loading } = useAuth()
  const [activePage, setActivePage] = useState('dashboard')
  const [pageFilter, setPageFilter] = useState({})

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    const contentEl = document.querySelector('.admin-content')
    if (contentEl) {
      contentEl.scrollTop = 0
    }
  }, [activePage])

  // State cho biểu mẫu đăng nhập riêng tại cổng /admin
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleNavigate = (pageId, filter = {}) => {
    setActivePage(pageId)
    setPageFilter(filter)
  }

  const handleAdminLogin = async (e) => {
    e.preventDefault()
    setAuthError('')
    setSubmitting(true)
    try {
      const loggedInUser = await login(email.trim(), password)
      const role = loggedInUser?.role || loggedInUser?.user?.role
      if (role && role !== 'admin') {
        logout()
        setAuthError('Tài khoản này không có quyền Quản trị viên.')
      }
    } catch (err) {
      setAuthError(err?.message || 'Email hoặc mật khẩu quản trị không chính xác.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleLogout = () => {
    logout()
    setActivePage('dashboard')
    setPageFilter({})
    setEmail('')
    setPassword('')
    setAuthError('')
  }

  // 1. Trạng thái đang xác thực phiên đăng nhập
  if (loading) {
    return (
      <main className="admin-access-state">
        <div className="admin-loading-mark">S</div>
        <p>Đang kiểm tra phiên làm việc quản trị...</p>
      </main>
    )
  }

  // 2. Đã đăng nhập nhưng tài khoản là User thường -> chặn tại chỗ
  if (user && !isAdmin) {
    return (
      <main className="admin-access-state">
        <div className="admin-access-card">
          <div className="admin-loading-mark">!</div>
          <p className="admin-eyebrow">TRUY CẬP BỊ TỪ CHỐI</p>
          <h2>Không có quyền quản trị</h2>
          <p>
            Tài khoản <b>{user.email}</b> thuộc nhóm khách hàng. Vui lòng đăng xuất và đăng nhập bằng tài khoản Quản trị viên.
          </p>
          <button
            type="button"
            className="admin-primary-button"
            style={{ width: '100%' }}
            onClick={handleLogout}
          >
            Đăng xuất khỏi tài khoản này
          </button>
        </div>
      </main>
    )
  }

  // 3. Chưa đăng nhập -> hiển thị cổng đăng nhập quản trị độc lập ngay tại /admin
  if (!user || !isAdmin) {
    return (
      <main className="admin-access-state">
        <div className="admin-access-card">
          <div className="admin-loading-mark">S</div>
          <p className="admin-eyebrow">SOLÉA ADMINISTRATION</p>
          <h1>Đăng nhập Quản trị</h1>
          <p>Khu vực dành riêng cho đội ngũ vận hành và quản lý hệ thống Soléa.</p>

          {authError && (
            <div className="admin-alert error" style={{ textAlign: 'left' }}>
              <span>{authError}</span>
              <button type="button" onClick={() => setAuthError('')}>×</button>
            </div>
          )}

          <form className="admin-login-form" onSubmit={handleAdminLogin}>
            <label>
              Email quản trị
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="admin@solea.vn"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label>
              Mật khẩu
              <input
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>

            <button
              type="submit"
              className="admin-primary-button"
              disabled={submitting}
              style={{ width: '100%', marginTop: 6, height: 42 }}
            >
              {submitting ? 'Đang xác thực...' : 'Vào trang quản trị'}
            </button>
          </form>
        </div>
      </main>
    )
  }

  // 4. Đã xác thực quyền Admin -> render trang con tương ứng
  const renderPage = () => {
    switch (activePage) {
      case 'products':
        return <AdminProducts initialFilter={pageFilter} />
      case 'categories':
        return <AdminCategories />
      case 'users':
        return <AdminUsers />
      case 'orders':
        return <AdminOrders initialFilter={pageFilter} />
      case 'returns':
        return <AdminReturns initialFilter={pageFilter} />
      case 'blog':
        return <AdminBlogs initialFilter={pageFilter} />
      case 'reviews':
        return <AdminReviews />
      case 'logs':
        return <AdminLogs />
      default:
        return <AdminDashboard onNavigate={handleNavigate} />
    }
  }

  return (
    <AdminLayout
      activePage={activePage}
      onNavigate={handleNavigate}
      pageTitle={PAGE_TITLES[activePage] || 'Tổng quan'}
      onLogout={handleLogout}
      user={user}
    >
      {renderPage()}
    </AdminLayout>
  )
}
