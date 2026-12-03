
import React from "react";
import { ShoppingBag } from "lucide-react";
import StatusBadge from "../components/common/StatusBadge";
import { formatCurrency } from "../data";

function formatDate(date) {
  if (!date) return "—";

  return new Date(`${date}T00:00:00`).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function Orders({ orders = [] }) {
  return (
    <div className="orders-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">QUẢN LÝ BÁN HÀNG</p>
          <h2>Quản lý đơn hàng</h2>
          <p>Theo dõi và quản lý các đơn hàng của Soléa.</p>
        </div>
      </div>

      <div className="orders-summary">
        <div className="orders-summary-card">
          <span>Tổng số đơn hàng</span>
          <strong>{orders.length}</strong>
        </div>

        <div className="orders-summary-card">
          <span>Đã giao</span>
          <strong>
            {orders.filter((order) => order.status === "Đã giao").length}
          </strong>
        </div>

        <div className="orders-summary-card">
          <span>Đang xử lý</span>
          <strong>
            {orders.filter((order) => order.status === "Đang xử lý").length}
          </strong>
        </div>

        <div className="orders-summary-card">
          <span>Đã hủy</span>
          <strong>
            {orders.filter((order) => order.status === "Đã hủy").length}
          </strong>
        </div>
      </div>

      <div className="orders-table-container">
        <div className="orders-table-heading">
          <div>
            <h3>Danh sách đơn hàng</h3>
            <p>Thông tin các đơn hàng hiện có trong hệ thống</p>
          </div>

          <span>{orders.length} đơn hàng</span>
        </div>

        {orders.length > 0 ? (
          <div className="table-responsive">
            <table className="orders-table">
              <thead>
                <tr>
                  <th>Mã đơn hàng</th>
                  <th>Khách hàng</th>
                  <th>Ngày đặt</th>
                  <th>Tổng tiền</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>

              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong className="order-id">#{order.id}</strong>
                    </td>
                    <td>{order.customer}</td>
                    <td>{formatDate(order.date)}</td>
                    <td className="order-total">
                      {formatCurrency(order.total)}
                    </td>
                    <td>
                      <StatusBadge status={order.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="orders-empty">
            <ShoppingBag size={34} />
            <strong>Chưa có đơn hàng</strong>
            <span>Đơn hàng mới sẽ được hiển thị tại đây.</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default Orders;
