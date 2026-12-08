
import React, { useEffect, useState } from "react";
import { X, PackagePlus, Plus, Trash2 } from "lucide-react";

const EMPTY_VARIANT = {
  size: "FREE",
  color: "Mặc định",
  sku: "",
  stock_quantity: 0,
};

const EMPTY_PRODUCT = {
  name: "",
  category_id: "",
  category: "",
  description: "",
  base_price: "",
  sale_price: "",
  status: "active",
  variants: [{ ...EMPTY_VARIANT }],
};

function getInitialFormData(product) {
  if (!product) {
    return {
      ...EMPTY_PRODUCT,
      variants: [{ ...EMPTY_VARIANT }],
    };
  }

  return {
    name: product.name || "",
    category_id: product.category_id ?? "",
    category: product.category_name || product.category || "",
    description: product.description || "",
    base_price: product.base_price ?? product.price ?? "",
    sale_price: product.sale_price ?? "",
    status: product.status || "active",
    variants:
      product.variants?.length > 0
        ? product.variants.map((variant) => ({
            variant_id: variant.variant_id,
            size: variant.size || "FREE",
            color: variant.color || "Mặc định",
            sku: variant.sku || "",
            stock_quantity: variant.stock_quantity ?? 0,
          }))
        : [
            {
              ...EMPTY_VARIANT,
              stock_quantity: product.stock ?? 0,
            },
          ],
  };
}

function ProductModal({
  isOpen,
  onClose,
  onSave,
  product = null,
  categories = [],
  saving = false,
}) {
  const [formData, setFormData] = useState(EMPTY_PRODUCT);
  const [error, setError] = useState("");

  useEffect(() => {
    setFormData(getInitialFormData(product));
    setError("");
  }, [product, isOpen]);

  if (!isOpen) return null;

  const handleChange = (event) => {
    const { name, value } = event.target;

    if (name === "category_id") {
      const selectedCategory = categories.find(
        (category) =>
          typeof category === "object"
            ? String(category.category_id) === value
            : category === value
      );

      setFormData((previous) => ({
        ...previous,
        category_id:
          typeof selectedCategory === "object"
            ? selectedCategory.category_id
            : "",
        category:
          typeof selectedCategory === "object"
            ? selectedCategory.name
            : selectedCategory || "",
      }));

      return;
    }

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleVariantChange = (index, field, value) => {
    setFormData((previous) => ({
      ...previous,
      variants: previous.variants.map((variant, variantIndex) =>
        variantIndex === index
          ? { ...variant, [field]: value }
          : variant
      ),
    }));
  };

  const addVariant = () => {
    setFormData((previous) => ({
      ...previous,
      variants: [
        ...previous.variants,
        { ...EMPTY_VARIANT },
      ],
    }));
  };

  const removeVariant = (index) => {
    setFormData((previous) => ({
      ...previous,
      variants: previous.variants.filter(
        (_, variantIndex) => variantIndex !== index
      ),
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setError("");

    if (!formData.name.trim()) {
      setError("Vui lòng nhập tên sản phẩm.");
      return;
    }

    if (!formData.category) {
      setError("Vui lòng chọn danh mục sản phẩm.");
      return;
    }

    if (
      formData.base_price === "" ||
      Number(formData.base_price) < 0
    ) {
      setError("Vui lòng nhập giá gốc hợp lệ.");
      return;
    }

    if (
      formData.sale_price !== "" &&
      (Number(formData.sale_price) < 0 ||
        Number(formData.sale_price) > Number(formData.base_price))
    ) {
      setError("Giá bán phải nhỏ hơn hoặc bằng giá gốc.");
      return;
    }

    if (formData.variants.length === 0) {
      setError("Sản phẩm phải có ít nhất một biến thể.");
      return;
    }

    for (let index = 0; index < formData.variants.length; index++) {
      const variant = formData.variants[index];

      if (!variant.size.trim() || !variant.color.trim()) {
        setError(`Vui lòng nhập kích thước và màu sắc ở biến thể ${index + 1}.`);
        return;
      }

      if (!variant.sku.trim()) {
        setError(`Vui lòng nhập SKU ở biến thể ${index + 1}.`);
        return;
      }

      if (
        variant.stock_quantity === "" ||
        Number(variant.stock_quantity) < 0
      ) {
        setError(`Số lượng tồn kho ở biến thể ${index + 1} không hợp lệ.`);
        return;
      }
    }

    const variants = formData.variants.map((variant) => ({
      ...variant,
      size: variant.size.trim(),
      color: variant.color.trim(),
      sku: variant.sku.trim(),
      stock_quantity: Number(variant.stock_quantity),
    }));

    const totalStock = variants.reduce(
      (total, variant) => total + variant.stock_quantity,
      0
    );

    onSave({
      ...formData,
      name: formData.name.trim(),
      description: formData.description.trim(),
      category_id: formData.category_id
        ? Number(formData.category_id)
        : null,
      base_price: Number(formData.base_price),
      sale_price:
        formData.sale_price === ""
          ? null
          : Number(formData.sale_price),
      status: formData.status,

      // Các trường tương thích tạm thời với giao diện cũ.
      price:
        formData.sale_price === ""
          ? Number(formData.base_price)
          : Number(formData.sale_price),
      stock: totalStock,

      variants,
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
                Quản lý thông tin và các biến thể của sản phẩm.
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
                name="category_id"
                value={
                  formData.category_id !== ""
                    ? String(formData.category_id)
                    : formData.category
                }
                onChange={handleChange}
                required
              >
                <option value="">Chọn danh mục</option>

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
            </div>

            <div className="form-group">
              <label htmlFor="product-description">Mô tả sản phẩm</label>
              <textarea
                id="product-description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Nhập mô tả sản phẩm"
                rows={3}
              />
            </div>

            <div className="product-form-row">
              <div className="form-group">
                <label htmlFor="product-base-price">Giá gốc (VNĐ)</label>
                <input
                  id="product-base-price"
                  name="base_price"
                  type="number"
                  min="0"
                  step="1000"
                  value={formData.base_price}
                  onChange={handleChange}
                  placeholder="Ví dụ: 450000"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="product-sale-price">Giá bán (VNĐ)</label>
                <input
                  id="product-sale-price"
                  name="sale_price"
                  type="number"
                  min="0"
                  step="1000"
                  value={formData.sale_price}
                  onChange={handleChange}
                  placeholder="Để trống nếu không giảm giá"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="product-status">Trạng thái kinh doanh</label>
              <select
                id="product-status"
                name="status"
                value={formData.status}
                onChange={handleChange}
              >
                <option value="active">Đang kinh doanh</option>
                <option value="inactive">Ngừng kinh doanh</option>
              </select>
            </div>

            <div className="variant-section">
              <div className="variant-heading">
                <div>
                  <h3>Biến thể sản phẩm</h3>
                  <p>Quản lý kích thước, màu sắc và tồn kho riêng.</p>
                </div>

                <button
                  type="button"
                  className="secondary-button"
                  onClick={addVariant}
                >
                  <Plus size={16} />
                  Thêm biến thể
                </button>
              </div>

              {formData.variants.map((variant, index) => (
                <div className="variant-card" key={variant.variant_id || index}>
                  <div className="variant-card-heading">
                    <strong>Biến thể {index + 1}</strong>

                    <button
                      type="button"
                      className="product-modal-close"
                      onClick={() => removeVariant(index)}
                      disabled={formData.variants.length === 1}
                      aria-label={`Xóa biến thể ${index + 1}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <div className="product-form-row">
                    <div className="form-group">
                      <label>Kích thước</label>
                      <input
                        value={variant.size}
                        onChange={(event) =>
                          handleVariantChange(index, "size", event.target.value)
                        }
                        placeholder="S, M, L, XL, FREE..."
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>Màu sắc</label>
                      <input
                        value={variant.color}
                        onChange={(event) =>
                          handleVariantChange(index, "color", event.target.value)
                        }
                        placeholder="Ví dụ: Đen, Trắng..."
                        required
                      />
                    </div>
                  </div>

                  <div className="product-form-row">
                    <div className="form-group">
                      <label>Mã SKU</label>
                      <input
                        value={variant.sku}
                        onChange={(event) =>
                          handleVariantChange(index, "sku", event.target.value)
                        }
                        placeholder="Nhập mã SKU"
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>Số lượng tồn kho</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={variant.stock_quantity}
                        onChange={(event) =>
                          handleVariantChange(
                            index,
                            "stock_quantity",
                            event.target.value
                          )
                        }
                        required
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <p className="product-modal-note">
              Tổng tồn kho:{" "}
              {formData.variants.reduce(
                (total, variant) =>
                  total + (Number(variant.stock_quantity) || 0),
                0
              )}{" "}
              sản phẩm. Trạng thái kinh doanh được quản lý độc lập với tồn kho.
            </p>

            {error && (
              <p className="product-modal-note" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
            >
              Hủy
            </button>

            <button type="submit" className="primary-button" disabled={saving}>
              {saving ? "Đang lưu..." : "Lưu sản phẩm"}
              {product ? "Lưu thay đổi" : "Thêm sản phẩm"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ProductModal;
