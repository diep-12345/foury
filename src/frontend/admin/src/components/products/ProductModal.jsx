
import React, { useEffect, useState } from "react";
import { X, PackagePlus } from "lucide-react";

const EMPTY_PRODUCT = {
  name: "",
  category: "",
  price: "",
  stock: "",
};

function ProductModal({
  isOpen,
  onClose,
  onSave,
  product = null,
  categories = [],
}) {
  const [formData, setFormData] = useState(EMPTY_PRODUCT);

  useEffect(() => {
    if (product) {
      setFormData({
        name: product.name || "",
        category: product.category || "",
        price: product.price ?? "",
        stock: product.stock ?? "",
      });
    } else {
      setFormData({ ...EMPTY_PRODUCT });
    }
  }, [product, isOpen]);

  if (!isOpen) return null;

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!formData.name.trim()) {
      return;
    }

    if (!formData.category) {
      return;
    }

    if (formData.price === "" || Number(formData.price) < 0) {
      return;
    }

    if (formData.stock === "" || Number(formData.stock) < 0) {
      return;
    }

    onSave({
      ...formData,
      name: formData.name.trim(),
      price: Number(formData.price),
      stock: Number(formData.stock),
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="product-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-modal-title"
      >
        <div className="modal-heading">
          <div className="product-modal-title">
            <div className="product-modal-icon">
              <PackagePlus size={21} />
            </div>

            <div>
              <h2 id="product-modal-title">
                {product ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm mới"}
              </h2>
              <p>
                {product
                  ? "Cập nhật thông tin sản phẩm trong cửa hàng."
                  : "Điền thông tin để thêm sản phẩm vào cửa hàng."}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="product-modal-close"
            onClick={onClose}
            aria-label="Đóng"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="product-modal-body">
            <div className="form-group">
              <label htmlFor="product-name">Tên sản phẩm</label>
              <input
                id="product-name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Nhập tên sản phẩm"
                maxLength={120}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="product-category">Danh mục</label>
              <select
                id="product-category"
                name="category"
                value={formData.category}
                onChange={handleChange}
                required
              >
                <option value="">Chọn danh mục</option>

                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div className="product-form-row">
              <div className="form-group">
                <label htmlFor="product-price">Giá bán (VNĐ)</label>
                <input
                  id="product-price"
                  name="price"
                  type="number"
                  min="0"
                  step="1000"
                  value={formData.price}
                  onChange={handleChange}
                  placeholder="Ví dụ: 450000"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="product-stock">Số lượng tồn kho</label>
                <input
                  id="product-stock"
                  name="stock"
                  type="number"
                  min="0"
                  step="1"
                  value={formData.stock}
                  onChange={handleChange}
                  placeholder="Nhập số lượng"
                  required
                />
              </div>
            </div>

            <p className="product-modal-note">
              Trạng thái sản phẩm sẽ tự động cập nhật theo số lượng tồn kho.
            </p>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
            >
              Hủy
            </button>

            <button type="submit" className="primary-button">
              {product ? "Lưu thay đổi" : "Thêm sản phẩm"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ProductModal;
