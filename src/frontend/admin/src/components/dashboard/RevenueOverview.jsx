import React from "react";
import { ShoppingBag } from "lucide-react";
import { formatCurrency } from "../../data";

function RevenueOverview({ totalRevenue = 0, orders = [] }) {
  const delivered = orders.filter(
    (order) => order.status === "Đã giao"
  ).length;

  const processing = orders.filter(
    (order) => order.status === "Đang xử lý"
  ).length;

  const cancelled = orders.filter(
    (order) => order.status === "Đã hủy"
  ).length;

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h3>Tổng quan đơn hàng</h3>
          <p>Dữ liệu đơn hàng hiện có trong hệ thống</p>
        </div>
        <ShoppingBag size={20} />
      </div>

      <div className="revenue-highlight">
        <span>Tổng giá trị đơn hàng</span>
        <strong>{formatCurrency(totalRevenue)}</strong>
      </div>

      <div className="order-summary">
        <div>
          <span className="summary-dot dot-pink" />
          <span>Đã giao</span>
          <strong>{delivered}</strong>
        </div>

        <div>
          <span className="summary-dot dot-brown" />
          <span>Đang xử lý</span>
          <strong>{processing}</strong>
        </div>

        <div>
          <span className="summary-dot dot-beige" />
          <span>Đã hủy</span>
          <strong>{cancelled}</strong>
        </div>
      </div>

      <p className="demo-note">
        * Số liệu minh họa từ dữ liệu mẫu, chưa phải doanh thu thực tế.
      </p>
    </section>
  );
}

export default RevenueOverview;