import React, { useEffect, useMemo, useState } from 'react'
import ProductToolbar from '../../components/admin/products/ProductToolbar.jsx'
import ProductTable from '../../components/admin/products/ProductTable.jsx'
import ProductModal from '../../components/admin/products/ProductModal.jsx'
import { getProducts, createProduct, updateProduct, hideProduct } from '../../services/admin/productService.js'
import { getCategories } from '../../services/admin/categoryService.js'

export default function Products() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function loadData() {
    setLoading(true)
    setError('')
    try {
      const [productRows, categoryRows] = await Promise.all([getProducts(), getCategories({ active: false })])
      setCategories(categoryRows)
      const categoryNames = new Map(categoryRows.map((item) => [String(item.category_id), item.name]))
      setProducts(productRows.map((item) => ({ ...item, category_name: categoryNames.get(String(item.category_id)) || 'Chưa phân loại' })))
    } catch (err) {
      setError(err.message || 'Không tải được dữ liệu sản phẩm.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadData() }, [])

  const filteredProducts = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase()
    return products.filter((product) => {
      const matchKeyword = String(product.name || '').toLowerCase().includes(keyword)
        || String(product.product_id || '').includes(keyword)
      const matchCategory = selectedCategory === 'all'
        || String(product.category_id) === String(selectedCategory)
      return matchKeyword && matchCategory
    })
  }, [products, searchTerm, selectedCategory])

  function openCreate() { setEditingProduct(null); setIsModalOpen(true); setError('') }
  function openEdit(product) { setEditingProduct(product); setIsModalOpen(true); setError('') }

  async function handleDelete(product) {
    if (!window.confirm(`Bạn có chắc chắn muốn ẩn sản phẩm "${product.name}"?`)) return
    setError(''); setNotice('')
    try {
      await hideProduct(product.product_id)
      setProducts((rows) => rows.filter((row) => row.product_id !== product.product_id))
      setNotice('Đã ẩn sản phẩm thành công.')
    } catch (err) { setError(err.message || 'Không thể ẩn sản phẩm.') }
  }

  async function handleSave(formData) {
    setSaving(true); setError(''); setNotice('')
    try {
      if (editingProduct) {
        const updated = await updateProduct(editingProduct.product_id, formData)
        setProducts((rows) => rows.map((row) => row.product_id === updated.product_id ? updated : row))
        setNotice('Đã cập nhật sản phẩm. Lưu ý: API hiện chỉ cập nhật thông tin cơ bản, chưa sửa biến thể hiện có.')
      } else {
        const created = await createProduct(formData)
        setProducts((rows) => [created, ...rows])
        setNotice('Đã thêm sản phẩm vào cơ sở dữ liệu.')
      }
      setIsModalOpen(false); setEditingProduct(null)
    } catch (err) { setError(err.message || 'Không thể lưu sản phẩm.') }
    finally { setSaving(false) }
  }

  return <div className="products-page">
    <div className="page-heading"><div><h2>Quản lý sản phẩm</h2><p>Dữ liệu được tải và cập nhật trực tiếp qua Backend Soléa.</p></div></div>
    {error && <div className="admin-alert admin-alert-error" role="alert">{error}</div>}
    {notice && <div className="admin-alert admin-alert-success" role="status">{notice}</div>}
    <ProductToolbar searchTerm={searchTerm} onSearchChange={setSearchTerm} selectedCategory={selectedCategory} onCategoryChange={setSelectedCategory} categories={categories} onAddProduct={openCreate} />
    <div className="product-results-info">{loading ? 'Đang tải dữ liệu...' : <>Hiển thị <strong>{filteredProducts.length}</strong> / {products.length} sản phẩm</>}</div>
    {loading ? <div className="admin-loading">Đang tải danh sách sản phẩm...</div> : <ProductTable products={filteredProducts} onEdit={openEdit} onDelete={handleDelete} />}
    <ProductModal isOpen={isModalOpen} onClose={() => !saving && setIsModalOpen(false)} onSave={handleSave} product={editingProduct} categories={categories} saving={saving} />
  </div>
}
