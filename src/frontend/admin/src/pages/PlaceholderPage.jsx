import React from "react";

function PlaceholderPage({ title, description }) {
  return (
    <div className="placeholder-page">
      <div className="page-heading">
        <div>
          <h2>{title}</h2>
          <p>{description || `Quản lý thông tin ${title.toLowerCase()} của Soléa.`}</p>
        </div>
      </div>

      <div className="placeholder-content">
        <p>Chức năng đang được phát triển.</p>
      </div>
    </div>
  );
}

export default PlaceholderPage;

