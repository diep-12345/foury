import { useEffect, useMemo, useState } from 'react'
import { createAdminProduct, createAdminVariant, fetchAdminCategories, fetchAdminProducts, hideAdminProduct, updateAdminProduct } from '../../services/admin/adminService.js'

const emptyForm = { name: '', description: '', category_id: '', base_price: '', sale_price: '' }
const currency = (value) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(Number(value || 0))

export default function AdminProducts() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [variantProduct, setVariantProduct] = useState(null)
  const [variantForm, setVariantForm] = useState({ size: '', color: '', sku: '', stock_quantity: '0' })

  async function load() {
    setLoading(true); setError('')
    try {
      const [productResult, categoryRows] = await Promise.all([fetchAdminProducts({ limit: 100 }), fetchAdminCategories()])
      setProducts(productResult?.items || [])
      setCategories(Array.isArray(categoryRows) ? categoryRows : [])
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const filtered = useMemo(() => products.filter((product) => {
    const matchesQuery = `${product.name} ${product.product_id}`.toLowerCase().includes(query.toLowerCase())
    return matchesQuery && (statusFilter === 'all' || product.status === statusFilter)
  }), [products, query, statusFilter])

  function openCreate() { setEditing(null); setForm(emptyForm); setModal(true) }
  function openEdit(product) {
    setEditing(product)
    setForm({
      name: product.name || '',
      description: product.description || '',
      category_id: String(product.category_id || ''),
      base_price: String(product.base_price ?? ''),
      sale_price: product.sale_price == null ? '' : String(product.sale_price),
    })
    setModal(true)
  }

  async function submit(event) {
    event.preventDefault(); setSaving(true); setNotice(''); setError('')
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      category_id: Number(form.category_id),
      base_price: Number(form.base_price),
      sale_price: form.sale_price === '' ? null : Number(form.sale_price),
    }
    try {
      if (editing) await updateAdminProduct(editing.product_id, payload)
      else await createAdminProduct({ ...payload, variants: [], images: [] })
      setModal(false); setNotice(editing ? 'Đã cập nhật sản phẩm.' : 'Đã tạo sản phẩm.'); await load()
    } catch (err) { setError(err.message) } finally { setSaving(false) }
  }

  async function submitVariant(event) {
    event.preventDefault()
    setError('')
    const stockQty = Number(variantForm.stock_quantity)
    if (!Number.isInteger(stockQty) || stockQty < 0) {
      setError('Số lượng tồn kho phải là số nguyên không âm.')
      return
    }
    setSaving(true)
    try {
      await createAdminVariant(variantProduct.product_id, {
        size: variantForm.size.trim(),
        color: variantForm.color.trim(),
        sku: variantForm.sku.trim(),
        stock_quantity: stockQty,
      })
      setVariantProduct(null)
      setVariantForm({ size: '', color: '', sku: '', stock_quantity: '0' })
      setNotice('Đã thêm biến thể sản phẩm.')
      await load()
    } catch (err) { setError(err.message) } finally { setSaving(false) }
  }

  async function hideProduct(product) {
    if (!window.confirm(`Bạn muốn ẩn sản phẩm “${product.name}” khỏi cửa hàng?`)) return
    try { await hideAdminProduct(product.product_id); setNotice('Đã ẩn sản phẩm.'); await load() } catch (err) { setError(err.message) }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div><p className="admin-eyebrow">QUẢN LÝ CỬA HÀNG</p><h1>Sản phẩm</h1><p className="admin-subtitle">Quản lý danh sách, thông tin và trạng thái sản phẩm.</p></div>
        <button className="admin-primary-button" onClick={openCreate}>＋ Thêm sản phẩm</button>
      </div>
      {notice && <div className="admin-alert success">{notice}<button onClick={() => setNotice('')}>×</button></div>}
      {error && <div className="admin-alert error">{error}<button onClick={() => setError('')}>×</button></div>}
      <section className="admin-panel">
        <div className="admin-toolbar">
          <label className="admin-search">⌕ <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm theo tên hoặc mã sản phẩm..." /></label>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang bán</option>
            <option value="hidden">Đã ẩn</option>
            <option value="out_of_stock">Hết hàng</option>
          </select>
          <button className="admin-outline-button" onClick={load}>↻ Làm mới</button>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>SẢN PHẨM</th><th>DANH MỤC</th><th>GIÁ BÁN</th><th>TỒN KHO</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan="6" className="table-message">Đang tải sản phẩm...</td></tr> : filtered.length === 0 ? <tr><td colSpan="6" className="table-message">Không tìm thấy sản phẩm phù hợp.</td></tr> : filtered.map((product) => {
                const stock = (product.variants || []).reduce((sum, variant) => sum + Number(variant.stock_quantity || 0), 0)
                const category = categories.find((item) => item.category_id === product.category_id)
                return (
                  <tr key={product.product_id}>
                    <td><div className="product-cell"><div className="product-thumb">{product.images?.[0]?.image_url ? <img src={product.images[0].image_url} alt="" /> : 'S'}</div><div><b>{product.name}</b><small>SP-{String(product.product_id).padStart(4, '0')}</small></div></div></td>
                    <td>{category?.name || `Danh mục #${product.category_id}`}</td>
                    <td><b>{currency(product.sale_price ?? product.base_price)}</b>{product.sale_price != null && <small className="old-price">{currency(product.base_price)}</small>}</td>
                    <td>{stock}</td>
                    <td><span className={`admin-badge ${product.status === 'active' ? 'success' : product.status === 'hidden' ? 'muted' : 'warning'}`}>{product.status === 'active' ? 'Đang bán' : product.status === 'hidden' ? 'Đã ẩn' : 'Hết hàng'}</span></td>
                    <td><div className="table-actions"><button onClick={() => openEdit(product)}>Sửa</button><button onClick={() => { setVariantProduct(product); setVariantForm({ size: '', color: '', sku: '', stock_quantity: '0' }) }}>Biến thể</button>{product.status !== 'hidden' && <button className="danger-link" onClick={() => hideProduct(product)}>Ẩn</button>}</div></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="admin-table-foot">Hiển thị {filtered.length} / {products.length} sản phẩm đã tải</div>
      </section>

      {variantProduct && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setVariantProduct(null)}>
          <form className="admin-modal" onSubmit={submitVariant}>
            <div className="admin-modal-heading"><div><p className="admin-eyebrow">QUẢN LÝ TỒN KHO</p><h2>Thêm biến thể</h2><p className="admin-subtitle">{variantProduct.name}</p></div><button type="button" className="modal-close" onClick={() => setVariantProduct(null)}>×</button></div>
            <div className="admin-form-row"><label>Kích cỡ<input required value={variantForm.size} onChange={(e) => setVariantForm({ ...variantForm, size: e.target.value })} placeholder="S, M, L..." /></label><label>Màu sắc<input required value={variantForm.color} onChange={(e) => setVariantForm({ ...variantForm, color: e.target.value })} /></label></div>
            <label>Mã SKU<input required value={variantForm.sku} onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })} /></label>
            <label>Số lượng tồn<input required type="number" min="0" step="1" value={variantForm.stock_quantity} onChange={(e) => setVariantForm({ ...variantForm, stock_quantity: e.target.value })} /></label>
            <div className="admin-modal-actions"><button type="button" className="admin-outline-button" onClick={() => setVariantProduct(null)}>Hủy</button><button className="admin-primary-button" disabled={saving}>{saving ? 'Đang lưu...' : 'Thêm biến thể'}</button></div>
          </form>
        </div>
      )}

      {modal && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setModal(false)}>
          <form className="admin-modal" onSubmit={submit}>
            <div className="admin-modal-heading"><div><p className="admin-eyebrow">THÔNG TIN SẢN PHẨM</p><h2>{editing ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}</h2></div><button type="button" className="modal-close" onClick={() => setModal(false)}>×</button></div>
            <label>Tên sản phẩm<input required minLength="2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label>Danh mục<select required value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}><option value="">Chọn danh mục</option>{categories.map((category) => <option key={category.category_id} value={category.category_id}>{category.name}</option>)}</select></label>
            <div className="admin-form-row"><label>Giá gốc (VNĐ)<input required type="number" min="0" value={form.base_price} onChange={(e) => setForm({ ...form, base_price: e.target.value })} /></label><label>Giá khuyến mãi<input type="number" min="0" value={form.sale_price} onChange={(e) => setForm({ ...form, sale_price: e.target.value })} placeholder="Để trống nếu không giảm" /></label></div>
            <label>Mô tả<textarea rows="4" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
            <p className="admin-form-hint">Biến thể, hình ảnh và tồn kho có thể được bổ sung sau khi tạo sản phẩm.</p>
            <div className="admin-modal-actions"><button type="button" className="admin-outline-button" onClick={() => setModal(false)}>Hủy</button><button className="admin-primary-button" disabled={saving}>{saving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Tạo sản phẩm'}</button></div>
          </form>
        </div>
      )}
    </div>
  )
}