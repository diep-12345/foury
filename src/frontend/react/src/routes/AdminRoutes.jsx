import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext.jsx'
import AdminLayout from '../components/admin/layout/AdminLayout.jsx'
import AdminDashboard from '../pages/admin/AdminDashboard.jsx'
import AdminProducts from '../pages/admin/AdminProducts.jsx'
import AdminUsers from '../pages/admin/AdminUsers.jsx'
import AdminCategories from '../pages/admin/AdminCategories.jsx'
import AdminNotice from '../pages/admin/AdminNotice.jsx'
import '../styles/admin.css'

const pages = {
  dashboard: { title: 'Tổng quan' }, products: { title: 'Sản phẩm' }, categories: { title: 'Danh mục' },
  users: { title: 'Người dùng' }, orders: { title: 'Đơn hàng' }, vouchers: { title: 'Mã giảm giá' },
  blog: { title: 'Bài viết' }, reviews: { title: 'Đánh giá' }, settings: { title: 'Cài đặt' },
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
    case 'orders': page = <AdminNotice title="Quản lý đơn hàng" description="Backend hiện cung cấp API xem đơn hàng của tài khoản đang đăng nhập, chưa có API Admin để xem toàn bộ đơn hàng và cập nhật trạng thái." endpoints={['GET /orders/my', 'GET /orders/{order_id}', 'POST /orders/{order_id}/cancel']} />; break
    case 'vouchers': page = <AdminNotice title="Mã giảm giá" description="Backend hiện chưa có router và API quản lý mã giảm giá. Giao diện thao tác sẽ được triển khai sau khi thống nhất schema và nghiệp vụ với Backend." />; break
    case 'blog': page = <AdminNotice title="Quản lý bài viết" description="Backend có API bài viết gắn với tài khoản người dùng đăng nhập, nhưng chưa có cơ chế quản trị nội dung dành riêng cho Admin. Chưa bật thao tác chỉnh sửa hoặc xóa nội dung của người khác." endpoints={['GET /blogs', 'POST /blogs', 'PATCH /blogs/{blog_id}', 'DELETE /blogs/{blog_id}']} />; break
    case 'reviews': page = <AdminNotice title="Quản lý đánh giá" description="Backend hiện cho phép xem đánh giá theo sản phẩm và người dùng tự quản lý đánh giá của mình. Chưa có API Admin để kiểm duyệt toàn bộ đánh giá." endpoints={['GET /products/{product_id}/reviews', 'PATCH /reviews/{review_id}', 'DELETE /reviews/{review_id}']} />; break
    default: page = <AdminNotice title="Cài đặt hệ thống" description="Backend hiện chưa cung cấp API cấu hình cửa hàng. Các thiết lập sẽ được bổ sung khi có yêu cầu nghiệp vụ và API tương ứng." />
  }
  return <AdminLayout activePage={activePage} onNavigate={setActivePage} pageTitle={pages[activePage].title} onLogout={handleLogout} user={user}>{page}</AdminLayout>
}
