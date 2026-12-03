import React from "react";
import { Bell, Menu } from "lucide-react";

function Topbar({ pageTitle, onOpenSidebar }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          className="menu-toggle"
          aria-label="Mở menu"
          onClick={onOpenSidebar}
        >
          <Menu size={22} />
        </button>

        <div className="breadcrumb">
          <span>Soléa</span>
          <span>/</span>
          <strong>{pageTitle}</strong>
        </div>
      </div>

      <div className="topbar-right">
        <button className="icon-button" title="Thông báo">
          <Bell size={20} />
          <span className="notification-dot" />
        </button>

        <div className="topbar-divider" />

        <div className="topbar-user">
          <div className="profile-avatar">A</div>
          <span>Admin</span>
        </div>
      </div>
    </header>
  );
}

export default Topbar;
