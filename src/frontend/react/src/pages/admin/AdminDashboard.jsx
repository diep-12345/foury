import { useEffect, useState } from 'react'
import { fetchAdminProducts, fetchAdminUsers } from '../../services/admin/adminService.js'

const money = (value) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(Number(value || 0))

export default function AdminDashboard({ onNavigate }) {
  const [data, setData] = useState({ products: [], totalProducts: 0, users: [], loading: true, error: '' })
  useEffect(() => {
    let alive = true
    Promise.all([fetchAdminProducts(), fetchAdminUsers()]).then(([productResult, users]) => {
      if (!alive) return
      const products = productResult?.items || []
      setData({ products, totalProducts: productResult?.total ?? products.length, users, loading: false, error: '' })
    }).catch((error) => alive && setData((old) => ({ ...old, loading: false, error: error.message })))
    return () => { alive = false }
  }, [])
  const lowStock = data.products.filter((product) => (product.variants || []).reduce((sum, variant) => sum + Number(variant.stock_quantity || 0), 0) <= 5)
  const activeProducts = data.products.filter((product) => product.status === 'active').length
  return <div className="admin-page">
    <div className="admin-page-heading"><div><p className="admin-eyebrow">TỔNG QUAN CỬA HÀNG</p><h1>Chào mừng trở lại <span>✦</span></h1><p className="admin-subtitle">Đây là tình hình hoạt động hiện tại của Soléa.</p></div><div className="admin-date-pill">◷ &nbsp; Hôm nay</div></div>
    {data.error && <div className="admin-alert error">Không thể tải dữ liệu tổng quan: {data.error}</div>}
    <div className="admin-stat-grid">
      <article className="admin-stat-card"><div className="stat-card-top"><span>Tổng sản phẩm</span><i className="stat-icon pink">▦</i></div><strong>{data.loading ? '—' : data.totalProducts}</strong><small>Trong danh mục sản phẩm</small></article>
      <article className="admin-stat-card"><div className="stat-card-top"><span>Người dùng</span><i className="stat-icon lavender">♙</i></div><strong>{data.loading ? '—' : data.users.length}</strong><small>Tài khoản tải từ hệ thống</small></article>
      <article className="admin-stat-card"><div className="stat-card-top"><span>Sản phẩm đang bán</span><i className="stat-icon mint">✓</i></div><strong>{data.loading ? '—' : activeProducts}</strong><small>Trạng thái đang hoạt động</small></article>
      <article className="admin-stat-card"><div className="stat-card-top"><span>Cần bổ sung tồn kho</span><i className="stat-icon peach">!</i></div><strong>{data.loading ? '—' : lowStock.length}</strong><small>Số lượng tồn không quá 5</small></article>
    </div>
    <div className="admin-dashboard-grid">
      <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Sản phẩm cần chú ý</h2><p>Các sản phẩm có tổng tồn kho không quá 5</p></div><button className="admin-text-button" onClick={() => onNavigate('products')}>Quản lý sản phẩm →</button></div>
        {data.loading ? <div className="admin-empty">Đang tải dữ liệu...</div> : lowStock.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>SẢN PHẨM</th><th>MÃ</th><th>TỒN KHO</th><th>TRẠNG THÁI</th></tr></thead><tbody>{lowStock.slice(0, 5).map((product) => <tr key={product.product_id}><td><b>{product.name}</b></td><td>#{product.product_id}</td><td><b className="stock-low">{(product.variants || []).reduce((sum, v) => sum + Number(v.stock_quantity || 0), 0)}</b></td><td><span className="admin-badge warning">Sắp hết hàng</span></td></tr>)}</tbody></table></div> : <div className="admin-empty">Chưa có sản phẩm nào cần cảnh báo tồn kho.</div>}
      </section>
      <section className="admin-panel admin-welcome-panel"><div className="welcome-flower">✿</div><p className="admin-eyebrow">SOLEA ADMIN</p><h2>Vẻ đẹp bắt đầu từ sự chỉn chu.</h2><p>Quản lý sản phẩm, khách hàng và nội dung cửa hàng tại một nơi.</p><button className="admin-primary-button" onClick={() => onNavigate('products')}>Đi đến sản phẩm <span>→</span></button></section>
    </div>
    <div className="admin-note"><span>i</span><p>Số liệu được tải trực tiếp từ Backend. Một số chỉ số như doanh thu và đơn hàng sẽ xuất hiện khi Backend có API quản trị tương ứng.</p></div>
  </div>
}
