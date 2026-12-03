
import React from "react";
import { ArrowRight } from "lucide-react";
import { formatCurrency } from "../../data";
import StatusBadge from "../common/StatusBadge";

function formatDate(date) {
  if (!date) return "—";

  return new Date(`${date}T00:00:00`).toLocaleDateString("vi-VN");
}

function RecentOrders({ orders = [], onViewAll }) {
  return (
    <section className="panel table-panel">
      <div className="panel-heading">
        <div>
          <h3>Đơn hàng gần đây</h3>
          <p>Theo dõi những đơn hàng mới nhất</p>
        </div>

        <button
          type="button"
          className="text-button"
          onClick={onViewAll}
        >
          Xem tất cả <ArrowRight size={14} />
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="empty-state">
          Chưa có đơn hàng nào.
        </div>
      ) : (
        <div className="table-responsive">
          <table>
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
                  <td><strong>{order.id}</strong></td>
                  <td>{order.customer}</td>
                  <td>{formatDate(order.date)}</td>
                  <td>{formatCurrency(order.total)}</td>
                  <td><StatusBadge status={order.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default RecentOrders;
