
import React from "react";
import { Pencil, Trash2, PackageOpen } from "lucide-react";
import StatusBadge from "../../common/StatusBadge";
import { formatCurrency } from "../../../utils/formatters";

// Lấy mã sản phẩm theo cấu trúc dữ liệu hiện tại hoặc PostgreSQL.
function getProductId(product) {
  return product.product_id ?? product.id;
}

// Lấy tên danh mục.
function getCategoryName(product) {
  return product.category_name ?? product.category ?? "Chưa phân loại";
}

// Lấy giá bán: ưu tiên giá khuyến mãi nếu có.
function getProductPrice(product) {
  return product.sale_price ?? product.base_price ?? product.price ?? 0;
}

// Tính tổng tồn kho từ các biến thể sản phẩm.
function getProductStock(product) {
  if (Array.isArray(product.variants)) {
    return product.variants.reduce(
      (total, variant) =>
        total + Number(variant.stock_quantity || 0),
      0
    );
  }

  return Number(product.stock || 0);
}

// Chuẩn hóa trạng thái kinh doanh.
function getProductStatus(product) {
  if (product.status === "active") {
    return "Đang bán";
  }

  if (product.status === "hidden" || product.status === "inactive") {
    return "Ngừng bán";
  }

  if (product.status === "out_of_stock") {
    return "Hết hàng";
  }

  // Tương thích với dữ liệu mẫu cũ.
  if (
    product.status === "Đang bán" ||
    product.status === "Hết hàng" ||
    product.status === "Ngừng bán"
  ) {
    return product.status;
  }

  return "Chưa xác định";
}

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
                  <span>
                    Thử thay đổi từ khóa hoặc danh mục tìm kiếm.
                  </span>
                </div>
              </td>
            </tr>
          ) : (
            products.map((product) => {
              const productId = getProductId(product);
              const stock = getProductStock(product);
              const status = getProductStatus(product);

              return (
                <tr key={productId}>
                  <td>
                    <div className="product-table-name">
                      <strong>{product.name}</strong>
                      <span>{productId}</span>
                    </div>
                  </td>

                  <td>{getCategoryName(product)}</td>

                  <td className="product-price">
                    {formatCurrency(getProductPrice(product))}
                  </td>

                  <td>
                    <span
                      className={
                        stock <= 5
                          ? "product-stock low"
                          : "product-stock"
                      }
                    >
                      {stock}
                    </span>
                  </td>

                  <td>
                    <StatusBadge status={status} />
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
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export default ProductTable;
