import React from "react";

import StatCard from "../components/dashboard/StatCard";
import RevenueOverview from "../components/dashboard/RevenueOverview";
import InventoryAlert from "../components/dashboard/InventoryAlert";
import RecentOrders from "../components/dashboard/RecentOrders";

function Dashboard({
  stats = [],
  totalRevenue,
  orders = [],
  lowStockProducts = [],
  onViewAllOrders,
}) {
  const today = new Date().toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return (
    <>
      <div className="welcome-section">
        <p className="eyebrow">THỨC CÙNG SOLÉA</p>
        <h2>Chào mừng trở lại!</h2>
        <p>Đây là tình hình hoạt động cửa hàng của bạn.</p>
        <span className="date-label">{today}</span>
      </div>

      <div className="stats-grid">
        {stats.map((stat, index) => (
          <StatCard
            key={stat.title || index}
            title={stat.title}
            value={stat.value}
            change={stat.change}
            icon={stat.icon}
            description={stat.description}
          />
        ))}
      </div>

      <div className="dashboard-grid">
        <RevenueOverview
          totalRevenue={totalRevenue}
          orders={orders}
        />

        <InventoryAlert products={lowStockProducts} />
      </div>

      <RecentOrders
        orders={orders.slice(0, 5)}
        onViewAll={onViewAllOrders}
      />
    </>
  );
}

export default Dashboard;