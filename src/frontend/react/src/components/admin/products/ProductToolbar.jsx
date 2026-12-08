
import React from "react";
import { Plus, Search } from "lucide-react";

function ProductToolbar({
  searchTerm,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  categories = [],
  onAddProduct,
}) {
  return (
    <div className="product-toolbar">
      <div className="product-search">
        <Search size={18} />

        <input
          type="text"
          placeholder="Tìm theo tên hoặc mã sản phẩm..."
          value={searchTerm}
          onChange={(event) => onSearchChange(event.target.value)}
          aria-label="Tìm kiếm sản phẩm"
        />
      </div>

      <div className="product-toolbar-actions">
        <select
          value={selectedCategory}
          onChange={(event) => onCategoryChange(event.target.value)}
          aria-label="Lọc theo danh mục"
        >
          <option value="all">Tất cả danh mục</option>

          {categories.map((category) => {
            const isObject = typeof category === "object";

            const value = isObject
              ? String(category.category_id)
              : category;

            const label = isObject
              ? category.name
              : category;

            return (
              <option key={value} value={value}>
                {label}
              </option>
            );
          })}
        </select>

        <button
          type="button"
          className="primary-button product-add-button"
          onClick={onAddProduct}
        >
          <Plus size={17} />
          <span>Thêm sản phẩm</span>
        </button>
      </div>
    </div>
  );
}

export default ProductToolbar;
