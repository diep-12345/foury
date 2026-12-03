
import React, { useMemo, useState } from "react";

import {
  Wallet,
  ShoppingCart,
  Boxes,
  AlertTriangle,
} from "lucide-react";

import {
  initialProducts,
  initialOrders,
  formatCurrency,
} from "./data";

import AdminLayout from "./components/layout/AdminLayout";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Orders from "./pages/Orders";
import Customers from "./pages/Customers";
import PlaceholderPage from "./pages/PlaceholderPage";
import Vouchers from "./pages/Vouchers";
import Blog from "./pages/Blog";
import Reviews from "./pages/Reviews";
import Settings from "./pages/Settings";
import Login from "./pages/Login";

import "./styles.css";

const navigation = [
  { id: "dashboard", label: "Tổng quan" },
  { id: "products", label: "Sản phẩm" },
  { id: "orders", label: "Đơn hàng" },
  { id: "customers", label: "Khách hàng" },
  { id: "vouchers", label: "Mã giảm giá" },
  { id: "blog", label: "Bài viết" },
  { id: "reviews", label: "Đánh giá" },
  { id: "settings", label: "Cài đặt" },
];

function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [products, setProducts] = useState(initialProducts);
  const [orders] = useState(initialOrders);
  const [showLogin, setShowLogin] = useState(true);
  const pageTitle =
    navigation.find((item) => item.id === activePage)?.label || "Tổng quan";

  const totalRevenue = useMemo(
    () => orders.reduce((sum, order) => sum + Number(order.total || 0), 0),
    [orders]
  );

  const lowStockProducts = useMemo(
    () => products.filter((product) => product.stock <= 5),
    [products]
  );

  const stats = [
    {
      title: "Doanh thu",
      value: formatCurrency(totalRevenue),
      change: "+12,8%",
      icon: Wallet,
      description: "Tổng giá trị đơn hàng mẫu",
    },
    {
      title: "Đơn hàng",
      value: orders.length,
      change: "+8,2%",
      icon: ShoppingCart,
      description: "Tổng số đơn hàng",
    },
    {
      title: "Sản phẩm",
      value: products.length,
      change: "Đang quản lý",
      icon: Boxes,
      description: "Sản phẩm trong hệ thống",
    },
    {
      title: "Sắp hết hàng",
      value: lowStockProducts.length,
      change: "Cần kiểm tra",
      icon: AlertTriangle,
      description: "Sản phẩm còn tối đa 5 sản phẩm",
    },
  ];

  const renderPage = () => {
    switch (activePage) {
      case "dashboard":
        return (
          <Dashboard
            stats={stats}
            totalRevenue={totalRevenue}
            orders={orders}
            lowStockProducts={lowStockProducts}
            onViewAllOrders={() => setActivePage("orders")}
          />
        );

      case "products":
        return (
          <Products
            products={products}
            setProducts={setProducts}
          />
        );

      case "orders":
        return <Orders orders={orders} />;

      case "customers":
        return <Customers orders={orders} />;
      
      case "vouchers":
        return <Vouchers />;
      case "blog":
        return <Blog />;
      case "reviews":
        return <Reviews />;
      case "settings":
        return <Settings />;
      
        default:
        return (
          <PlaceholderPage
            title={pageTitle}
            description={`Chức năng quản lý ${pageTitle.toLowerCase()} đang được xây dựng.`}
          />
        );
    }
  };
  if (showLogin) {
    return (
      <Login onPreviewAdmin={() => setShowLogin(false)} />
    );
  }
  return (
    <AdminLayout
      activePage={activePage}
      onNavigate={setActivePage}
      pageTitle={pageTitle}
    >
      {renderPage()}
    </AdminLayout>
  );
}

export default App;
