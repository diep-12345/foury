
import React from "react";
import { Pencil, Trash2, PackageOpen } from "lucide-react";
import StatusBadge from "../common/StatusBadge";
import { formatCurrency } from "../../data";

function ProductTable({ products = [], onEdit, onDelete }) {
  return (
    <div className="product-table-container">
      <table className="product-table">
        <thead>
          <tr>
            <th>Sản phẩm</th>
            <th>Danh mục</th>
            <th>Giá bán</th>
            <th>Tồn kho</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>

        <tbody>
          {products.length === 0 ? (
            <tr>
              <td colSpan="6">
                <div className="product-table-empty">
                  <PackageOpen size={30} />
                  <strong>Không tìm thấy sản phẩm</strong>
                  <span>Thử thay đổi từ khóa hoặc danh mục tìm kiếm.</span>
                </div>
              </td>
            </tr>
          ) : (
            products.map((product) => (
              <tr key={product.id}>
                <td>
                  <div className="product-table-name">
                    <strong>{product.name}</strong>
                    <span>{product.id}</span>
                  </div>
                </td>

                <td>{product.category}</td>

                <td className="product-price">
                  {formatCurrency(Number(product.price || 0))}
                </td>

                <td>
                  <span
                    className={
                      Number(product.stock) <= 5
                        ? "product-stock low"
                        : "product-stock"
                    }
                  >
                    {product.stock ?? 0}
                  </span>
                </td>

                <td>
                  <StatusBadge
                    status={
                      Number(product.stock) > 0
                        ? "Đang bán"
                        : "Hết hàng"
                    }
                  />
                </td>

                <td>
                  <div className="product-table-actions">
                    <button
                      type="button"
                      className="edit-action"
                      title="Chỉnh sửa sản phẩm"
                      aria-label={`Chỉnh sửa ${product.name}`}
                      onClick={() => onEdit?.(product)}
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      type="button"
                      className="delete-action"
                      title="Xóa sản phẩm"
                      aria-label={`Xóa ${product.name}`}
                      onClick={() => onDelete?.(product)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default ProductTable;
