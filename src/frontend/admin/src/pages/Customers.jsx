
import React, { useMemo, useState } from "react";
import { Search, Users, ShoppingBag, Wallet } from "lucide-react";
import { formatCurrency } from "../data";
import StatusBadge from "../components/common/StatusBadge";

function formatDate(date) {
  if (!date) return "—";

  return new Date(`${date}T00:00:00`).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function Customers({ orders = [] }) {
  const [searchTerm, setSearchTerm] = useState("");

  // Gom các đơn hàng theo tên khách hàng.
  const customers = useMemo(() => {
    const customerMap = new Map();

    orders.forEach((order) => {
      const name = order.customer?.trim();

      if (!name) return;

      if (!customerMap.has(name)) {
        customerMap.set(name, {
          name,
          orderCount: 0,
          totalSpent: 0,
          orders: [],
          latestOrderDate: order.date,
        });
      }

      const customer = customerMap.get(name);

      customer.orderCount += 1;
      customer.totalSpent += Number(order.total) || 0;
      customer.orders.push(order);

      if (
        order.date &&
        (!customer.latestOrderDate || order.date > customer.latestOrderDate)
      ) {
        customer.latestOrderDate = order.date;
      }
    });

    return Array.from(customerMap.values()).sort(
      (a, b) => b.totalSpent - a.totalSpent
    );
  }, [orders]);

  const filteredCustomers = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    if (!keyword) return customers;

    return customers.filter((customer) =>
      customer.name.toLowerCase().includes(keyword)
    );
  }, [customers, searchTerm]);

  const totalSpent = customers.reduce(
    (sum, customer) => sum + customer.totalSpent,
    0
  );

  const totalCustomerOrders = customers.reduce(
    (sum, customer) => sum + customer.orderCount,
    0
  );

  return (
    <div className="customers-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">QUẢN LÝ KHÁCH HÀNG</p>
          <h2>Khách hàng</h2>
          <p>
            Theo dõi danh sách khách hàng và tình hình mua sắm tại Soléa.
          </p>
        </div>
      </div>

      <div className="customers-summary">
        <div className="customers-summary-card">
          <div className="customers-summary-icon">
            <Users size={20} />
          </div>
          <div>
            <p>Tổng khách hàng</p>
            <h3>{customers.length}</h3>
            <span>Khách hàng có phát sinh đơn hàng</span>
          </div>
        </div>

        <div className="customers-summary-card">
          <div className="customers-summary-icon">
            <ShoppingBag size={20} />
          </div>
          <div>
            <p>Tổng đơn hàng</p>
            <h3>{totalCustomerOrders}</h3>
            <span>Tổng số đơn trong dữ liệu</span>
          </div>
        </div>

        <div className="customers-summary-card">
          <div className="customers-summary-icon">
            <Wallet size={20} />
          </div>
          <div>
            <p>Tổng giá trị đơn hàng</p>
            <h3>{formatCurrency(totalSpent)}</h3>
            <span>Tính trên tất cả trạng thái đơn hàng</span>
          </div>
        </div>
      </div>

      <section className="customers-table-container">
        <div className="customers-table-heading">
          <div>
            <h3>Danh sách khách hàng</h3>
            <p>{filteredCustomers.length} khách hàng</p>
          </div>

          <div className="customers-search">
            <Search size={17} />
            <input
              type="text"
              placeholder="Tìm kiếm theo tên khách hàng..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </div>
        </div>

        {filteredCustomers.length > 0 ? (
          <div className="table-responsive">
            <table className="customers-table">
              <thead>
                <tr>
                  <th>Khách hàng</th>
                  <th>Số đơn hàng</th>
                  <th>Tổng chi tiêu</th>
                  <th>Đơn hàng gần nhất</th>
                  <th>Trạng thái gần nhất</th>
                </tr>
              </thead>

              <tbody>
                {filteredCustomers.map((customer) => {
                  const latestOrder = [...customer.orders].sort(
                    (a, b) => (b.date || "").localeCompare(a.date || "")
                  )[0];

                  return (
                    <tr key={customer.name}>
                      <td>
                        <div className="customer-name-cell">
                          <div className="customer-avatar">
                            {customer.name.charAt(0).toUpperCase()}
                          </div>
                          <span>{customer.name}</span>
                        </div>
                      </td>

                      <td>{customer.orderCount}</td>

                      <td className="customer-spending">
                        {formatCurrency(customer.totalSpent)}
                      </td>

                      <td>{formatDate(customer.latestOrderDate)}</td>

                      <td>
                        {latestOrder ? (
                          <StatusBadge status={latestOrder.status} />
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="customers-empty">
            <Users size={34} />
            <h3>Không tìm thấy khách hàng</h3>
            <p>
              {searchTerm
                ? "Thử tìm kiếm bằng tên khác."
                : "Chưa có dữ liệu khách hàng."}
            </p>
          </div>
        )}
      </section>

      <p className="customers-note">
        Lưu ý: Thông tin khách hàng được tổng hợp từ dữ liệu đơn hàng hiện có.
      </p>
    </div>
  );
}

export default Customers;
