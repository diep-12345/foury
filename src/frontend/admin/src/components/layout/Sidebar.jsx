import React from "react";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Users,
  Ticket,
  FileText,
  Star,
  Settings,
  X,
  ChevronDown,
} from "lucide-react";

const navigation = [
  { id: "dashboard", label: "Tổng quan", icon: LayoutDashboard },
  { id: "products", label: "Sản phẩm", icon: Package },
  { id: "orders", label: "Đơn hàng", icon: ShoppingBag },
  { id: "customers", label: "Khách hàng", icon: Users },
  { id: "vouchers", label: "Mã giảm giá", icon: Ticket },
  { id: "blog", label: "Bài viết", icon: FileText },
  { id: "reviews", label: "Đánh giá", icon: Star },
  { id: "settings", label: "Cài đặt", icon: Settings },
];

function Sidebar({
  activePage,
  onNavigate,
  sidebarOpen,
  setSidebarOpen,
}) {
  return (
    <>
      {sidebarOpen && (
        <button
          className="sidebar-overlay"
          aria-label="Đóng menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">S</div>

          <div>
            <h1>Soléa</h1>
            <span>ADMINISTRATION</span>
          </div>

          <button
            className="mobile-close"
            aria-label="Đóng menu"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-label">MENU CHÍNH</div>

        <nav className="sidebar-nav">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`nav-item ${
                  activePage === item.id ? "active" : ""
                }`}
                onClick={() => {
                  onNavigate(item.id);
                  setSidebarOpen(false);
                }}
              >
                <Icon size={19} strokeWidth={1.8} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="admin-profile">
            <div className="profile-avatar">A</div>

            <div>
              <strong>Administrator</strong>
              <span>Quản trị viên</span>
            </div>

            <ChevronDown size={16} />
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
