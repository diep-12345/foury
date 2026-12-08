import React from "react";

function StatCard({ title, value, change, icon: Icon, description }) {
  return (
    <div className="stat-card">
      <div className="stat-card-top">
        <span>{title}</span>
        {Icon && (
          <div className="stat-icon">
            <Icon size={20} />
          </div>
        )}
      </div>

      <h3>{value}</h3>

      <div className="stat-card-bottom">
        <span className="stat-note">{description}</span>
        <span className="stat-trend">{change}</span>
      </div>
    </div>
  );
}

export default StatCard;