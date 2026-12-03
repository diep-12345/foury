
import React, { useMemo, useState } from "react";

import ProductToolbar from "../components/products/ProductToolbar";
import ProductTable from "../components/products/ProductTable";
import ProductModal from "../components/products/ProductModal";

function Products({ products = [], setProducts }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const categories = useMemo(
    () => [...new Set(products.map((product) => product.category).filter(Boolean))],
    [products]
  );

  const filteredProducts = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        String(product.name || "").toLowerCase().includes(keyword) ||
        String(product.id || "").toLowerCase().includes(keyword);

      const matchesCategory =
        selectedCategory === "all" ||
        product.category === selectedCategory;

      return matchesSearch && matchesCategory;
    });
  }, [products, searchTerm, selectedCategory]);

  const handleAddProduct = () => {
    setEditingProduct(null);
    setIsModalOpen(true);
  };

  const handleEditProduct = (product) => {
    setEditingProduct(product);
    setIsModalOpen(true);
  };

  const handleDeleteProduct = (product) => {
    const confirmed = window.confirm(
      `Bạn có chắc chắn muốn xóa sản phẩm "${product.name}" không?`
    );

    if (confirmed) {
      setProducts((previous) =>
        previous.filter((item) => item.id !== product.id)
      );
    }
  };

  const handleSaveProduct = (formData) => {
    const stock = Number(formData.stock);

    const productData = {
      ...formData,
      price: Number(formData.price),
      stock,
      status: stock > 0 ? "Đang bán" : "Hết hàng",
    };

    if (editingProduct) {
      setProducts((previous) =>
        previous.map((item) =>
          item.id === editingProduct.id
            ? { ...item, ...productData, id: editingProduct.id }
            : item
        )
      );
    } else {
      const newProduct = {
        ...productData,
        id: `SP${Date.now().toString().slice(-8)}`,
      };

      setProducts((previous) => [...previous, newProduct]);
    }

    setIsModalOpen(false);
    setEditingProduct(null);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingProduct(null);
  };

  return (
    <div className="products-page">
      <div className="page-heading">
        <div>
          <h2>Quản lý sản phẩm</h2>
          <p>Quản lý danh sách và thông tin sản phẩm của Soléa.</p>
        </div>
      </div>

      <ProductToolbar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        categories={categories}
        onAddProduct={handleAddProduct}
      />

      <div className="product-results-info">
        Hiển thị <strong>{filteredProducts.length}</strong> / {products.length} sản phẩm
      </div>

      <ProductTable
        products={filteredProducts}
        onEdit={handleEditProduct}
        onDelete={handleDeleteProduct}
      />

      <ProductModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSave={handleSaveProduct}
        product={editingProduct}
        categories={categories}
      />
    </div>
  );
}

export default Products;
