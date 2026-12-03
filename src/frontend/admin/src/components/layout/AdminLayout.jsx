
import React, { useState } from "react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

function AdminLayout({
  activePage,
  onNavigate,
  pageTitle,
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="admin-layout">
      <Sidebar
        activePage={activePage}
        onNavigate={onNavigate}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
      />

      <main className="main-area">
        <Topbar
          pageTitle={pageTitle}
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        <div className="content-area">
          {children}
        </div>

        <footer className="admin-footer">
          © {new Date().getFullYear()} Soléa. Admin Dashboard.
        </footer>
      </main>
    </div>
  );
}

export default AdminLayout;
