
import React from "react";

const STATUS_CONFIG = {
  "Đã giao": {
    label: "Đã giao",
    className: "status-completed",
  },
  completed: {
    label: "Hoàn thành",
    className: "status-completed",
  },
  "Đang xử lý": {
    label: "Đang xử lý",
    className: "status-processing",
  },
  processing: {
    label: "Đang xử lý",
    className: "status-processing",
  },
  pending: {
    label: "Chờ xử lý",
    className: "status-pending",
  },
  "Đã hủy": {
    label: "Đã hủy",
    className: "status-cancelled",
  },
  cancelled: {
    label: "Đã hủy",
    className: "status-cancelled",
  },
  "Đang bán": {
    label: "Đang bán",
    className: "status-active",
  },
  active: {
    label: "Đang hoạt động",
    className: "status-active",
  },
  "Hết hàng": {
    label: "Hết hàng",
    className: "status-cancelled",
  },
  inactive: {
    label: "Ngừng hoạt động",
    className: "status-inactive",
  },
};

function StatusBadge({ status, label }) {
  const config = STATUS_CONFIG[status] || {
    label: status || "Không xác định",
    className: "status-default",
  };

  return (
    <span className={`status-badge ${config.className}`}>
      {label || config.label}
    </span>
  );
}

export default StatusBadge;
