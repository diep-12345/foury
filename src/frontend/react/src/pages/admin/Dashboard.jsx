import React from 'react'
import StatCard from '../../components/admin/dashboard/StatCard.jsx'
import InventoryAlert from '../../components/admin/dashboard/InventoryAlert.jsx'

export default function Dashboard({ stats = [], lowStockProducts = [] }) {
  const today = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
  return <>
    <div className="welcome-section"><p className="eyebrow">SOLÉA ADMINISTRATION</p><h2>Chào mừng trở lại!</h2><p>Tổng quan được tổng hợp từ dữ liệu Backend hiện có.</p><span className="date-label">{today}</span></div>
    <div className="stats-grid">{stats.map((stat, index) => <StatCard key={stat.title || index} {...stat} />)}</div>
    <div className="admin-alert">Do Backend chưa cung cấp API thống kê doanh thu và toàn bộ đơn hàng dành cho Admin, các chỉ số này chưa được hiển thị để tránh sử dụng số liệu giả.</div>
    <InventoryAlert products={lowStockProducts} />
  </>
}
