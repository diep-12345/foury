import React from "react";
import { AlertTriangle, Package } from "lucide-react";

function InventoryAlert({ products = [] }) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h3>Cảnh báo tồn kho</h3>
          <p>Sản phẩm cần chú ý</p>
        </div>
        <AlertTriangle size={20} />
      </div>

      {products.length === 0 ? (
        <div className="empty-state">
          <Package size={24} />
          <p>Không có sản phẩm nào cần cảnh báo.</p>
        </div>
      ) : (
        <div className="inventory-list">
          {products.map((product) => (
            <div className="inventory-item" key={product.id}>
              <div>
                <strong>{product.name}</strong>
                <span>{product.category}</span>
              </div>

              <span className="stock-warning">
                Còn {product.stock} sản phẩm
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default InventoryAlert;