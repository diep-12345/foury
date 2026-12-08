import React, { useEffect, useMemo, useState } from 'react'
import AdminLayout from '../components/admin/layout/AdminLayout.jsx'
import Dashboard from '../pages/admin/Dashboard.jsx'
import Products from '../pages/admin/Products.jsx'
import Users from '../pages/admin/Users.jsx'
import Categories from '../pages/admin/Categories.jsx'
import BackendNotice from '../pages/admin/BackendNotice.jsx'
import { getProducts } from '../services/admin/productService.js'
import { getAdminUsers } from '../services/admin/userService.js'
import { useAuth } from '../contexts/AuthContext.jsx'
import '../styles/admin.css'

const pageTitles = {
  dashboard: 'Tổng quan', products: 'Sản phẩm', categories: 'Danh mục', users: 'Người dùng',
  orders: 'Đơn hàng', vouchers: 'Mã giảm giá', blog: 'Bài viết', reviews: 'Đánh giá', settings: 'Cài đặt',
}

export default function AdminRoutes() {
  const { user, isAdmin, logout } = useAuth()
  const [activePage, setActivePage] = useState('dashboard')
  const [products, setProducts] = useState([])
  const [users, setUsers] = useState([])
  const [dashboardError, setDashboardError] = useState('')

  useEffect(() => {
    if (!isAdmin) return
    Promise.all([getProducts(), getAdminUsers({ skip: 0, limit: 100 })])
      .then(([productRows, userRows]) => { setProducts(productRows); setUsers(userRows) })
      .catch((error) => setDashboardError(error.message || 'Không tải được dữ liệu tổng quan.'))
  }, [isAdmin])

  const lowStockProducts = useMemo(() => products.filter((product) =>
    (product.variants || []).reduce((sum, variant) => sum + Number(variant.stock_quantity || 0), 0) <= 5
  ), [products])

  const stats = [
    { title: 'Người dùng', value: users.length, change: 'Dữ liệu Backend', description: 'Tài khoản được tải từ API quản trị' },
    { title: 'Sản phẩm', value: products.length, change: 'Dữ liệu Backend', description: 'Sản phẩm trong hệ thống' },
    { title: 'Sắp hết hàng', value: lowStockProducts.length, change: 'Cần kiểm tra', description: 'Tồn kho không quá 5 sản phẩm' },
  ]

  async function handleLogout() {
    await logout()
    window.location.assign('/')
  }

  if (!isAdmin) return <main className="page-container"><div className="empty-state"><h2>Bạn không có quyền truy cập</h2><p>Vui lòng đăng nhập bằng tài khoản quản trị viên.</p></div></main>

  let page
  if (activePage === 'dashboard') page = <>{dashboardError && <div className="admin-alert admin-alert-error">{dashboardError}</div>}<Dashboard stats={stats} lowStockProducts={lowStockProducts} /></>
  else if (activePage === 'products') page = <Products />
  else if (activePage === 'categories') page = <Categories />
  else if (activePage === 'users') page = <Users />
  else if (activePage === 'orders') page = <BackendNotice title="Quản lý đơn hàng" message="Backend hiện chỉ có GET /orders/my để xem đơn của tài khoản đang đăng nhập; chưa có API Admin lấy toàn bộ đơn hàng và cập nhật trạng thái. Không hiển thị dữ liệu mẫu để tránh nhầm với dữ liệu thật." />
  else if (activePage === 'vouchers') page = <BackendNotice title="Quản lý mã giảm giá" message="Chưa tìm thấy router/API voucher trong Backend hiện tại. Cần thống nhất schema và endpoint với thành viên Backend trước khi tích hợp." />
  else if (activePage === 'blog') page = <BackendNotice title="Quản lý bài viết" message="Backend có API bài viết nhưng hiện xác thực theo người dùng đăng nhập, chưa thấy cơ chế phân quyền Admin riêng. Cần xác nhận quyền sở hữu và chính sách quản trị trước khi bật thao tác CRUD." />
  else if (activePage === 'reviews') page = <BackendNotice title="Quản lý đánh giá" message="API hiện tại chỉ cho người dùng xem đánh giá theo sản phẩm và sửa/xóa đánh giá của chính họ. Chưa có API Admin để kiểm duyệt toàn bộ đánh giá." />
  else page = <BackendNotice title="Cài đặt" message="Chưa có API cài đặt cửa hàng trong Backend hiện tại." />

  return <AdminLayout activePage={activePage} onNavigate={setActivePage} pageTitle={pageTitles[activePage]} onLogout={handleLogout} user={user}>{page}</AdminLayout>
}
