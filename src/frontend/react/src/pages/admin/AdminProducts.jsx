import { useEffect, useState } from 'react'
import AdminPagination from '../../components/admin/AdminPagination.jsx'
import {
  fetchAdminProducts,
  fetchAdminCategories,
  createAdminProduct,
  updateAdminProduct,
  updateAdminProductStatus,
  deleteAdminProduct,
  createAdminVariant,
} from '../../services/admin/adminService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'

const formatMoney = (value) => `${Number(value || 0).toLocaleString('vi-VN')} ₫`
const formatPriceInput = (value) => {
  const digits = String(value ?? '').replace(/\D/g, '')
  return digits ? Number(digits).toLocaleString('vi-VN') : ''
}

const parsePriceInput = (value) => {
  const digits = String(value ?? '').replace(/\D/g, '')
  return digits ? Number(digits) : 0
}

const EMPTY_FORM = {
  product_name: '',
  category_id: '',
  base_price: '',
  sale_price: '',
  description: '',
  status: 'active',
}

export default function AdminProducts() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const limit = 20

  const [queryInput, setQueryInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)

  const [viewingProduct, setViewingProduct] = useState(null)

  const [variantProduct, setVariantProduct] = useState(null)
  const [variantForm, setVariantForm] = useState({ size: '', color: '', sku: '', stock_quantity: 0 })

  async function load(targetPage = page, targetKeyword = keyword, targetStatus = statusFilter) {
    setLoading(true)
    setError('')
    try {
      const [prodRes, catRes] = await Promise.all([
        fetchAdminProducts({
          page: targetPage,
          limit,
          keyword: targetKeyword || undefined,
          status: targetStatus,
        }),
        fetchAdminCategories({ active: undefined }).catch(() => []),
      ])
      setProducts(Array.isArray(prodRes?.items) ? prodRes.items : [])
      setTotal(Number(prodRes?.total || 0))
      setCategories(Array.isArray(catRes) ? catRes : [])
    } catch (err) {
      setError(err.message || 'Không tải được danh sách sản phẩm.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(page, keyword, statusFilter)
  }, [page, keyword, statusFilter])

  const getCategoryName = (product) => {
    if (product.category_name) return product.category_name
    const found = categories.find((item) => Number(item.category_id) === Number(product.category_id))
    return found?.name || found?.category_name || 'Chưa phân loại'
  }

  const getPrimaryImage = (product) => {
    const imgs = Array.isArray(product.images) ? product.images : []
    const primary = imgs.find((img) => img.is_primary) || imgs[0]
    return primary?.image_url || product.thumbnail_url || product.image_url || ''
  }

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setModalOpen(true)
  }

  const openEdit = (product) => {
    setEditing(product)
    setForm({
      product_name: product.product_name || '',
      category_id: product.category_id ?? '',
      base_price: product.base_price != null ? formatPriceInput(product.base_price) : '',
      sale_price: product.sale_price != null ? formatPriceInput(product.sale_price) : '',
      description: product.description || '',
      status: product.status === 'active' ? 'active' : 'hidden',
    })
    setModalOpen(true)
  }

  async function handleQuickStatusToggle(product, nextStatus) {
    setError('')
    setNotice('')
    try {
      await updateAdminProductStatus(product.product_id, nextStatus)
      setNotice(
        `Đã chuyển "${product.product_name}" sang trạng thái ${
          nextStatus === 'active' ? 'Đang bán' : 'Không bán (ẩn trên web user)'
        }.`
      )
      await load(page, keyword, statusFilter)
    } catch (err) {
      setError(err.message || 'Không cập nhật được trạng thái sản phẩm.')
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        product_name: form.product_name.trim(),
        category_id: Number(form.category_id),
        base_price: parsePriceInput(form.base_price),
        sale_price: String(form.sale_price).trim() === '' ? null : parsePriceInput(form.sale_price),
        description: form.description,
        status: form.status,
      }

      if (editing) {
        await updateAdminProduct(editing.product_id, payload)
        if (editing.status !== form.status) {
          await updateAdminProductStatus(editing.product_id, form.status)
        }
        setNotice(`Đã cập nhật sản phẩm "${payload.product_name}".`)
      } else {
        await createAdminProduct({ ...payload, variants: [], images: [] })
        setNotice(`Đã thêm sản phẩm "${payload.product_name}".`)
      }
      setModalOpen(false)
      await load(page, keyword, statusFilter)
    } catch (err) {
      setError(err.message || 'Không lưu được sản phẩm.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteProduct(product) {
    if (!window.confirm(`Bạn chắc chắn muốn XÓA VĨNH VIỄN sản phẩm "${product.product_name}" khỏi hệ thống?`)) return
    setError('')
    setNotice('')
    try {
      await deleteAdminProduct(product.product_id)
      setNotice(`Đã xóa vĩnh viễn sản phẩm "${product.product_name}".`)
      await load(page, keyword, statusFilter)
    } catch (err) {
      setError(err.message || 'Không xóa được sản phẩm.')
    }
  }

  async function handleAddVariant(e) {
    e.preventDefault()
    const stock = Number(variantForm.stock_quantity)
    if (!Number.isInteger(stock) || stock < 0) {
      setError('Số lượng tồn kho phải là số nguyên không âm.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await createAdminVariant(variantProduct.product_id, {
        ...variantForm,
        stock_quantity: stock,
      })
      setNotice(`Đã thêm biến thể cho "${variantProduct.product_name}".`)
      setVariantProduct(null)
      setVariantForm({ size: '', color: '', sku: '', stock_quantity: 0 })
      await load(page, keyword, statusFilter)
    } catch (err) {
      setError(err.message || 'Không thêm được biến thể.')
    } finally {
      setSaving(false)
    }
  }

  const viewingImages = Array.isArray(viewingProduct?.images) ? viewingProduct.images : []
  const viewingVariants = Array.isArray(viewingProduct?.variants) ? viewingProduct.variants : []

  return (
    <section className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">QUẢN LÝ CỬA HÀNG</p>
          <h1>Sản phẩm <span>Foury</span></h1>
          <p className="admin-subtitle">Quản lý danh mục, giá bán, biến thể tồn kho và trạng thái hiển thị trên website.</p>
        </div>
        <button className="admin-primary-button" onClick={openCreate}>+ Thêm sản phẩm</button>
      </div>

      {error && <div className="admin-alert error"><span>{error}</span><button onClick={() => setError('')}>×</button></div>}
      {notice && <div className="admin-alert success"><span>{notice}</span><button onClick={() => setNotice('')}>×</button></div>}

      <article className="admin-panel">
        <form
          className="admin-toolbar"
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            setKeyword(queryInput.trim())
          }}
        >
          <label className="admin-search">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Tìm theo tên sản phẩm..."
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
            />
          </label>
          <button type="submit" className="admin-primary-button" disabled={loading}>Tìm</button>
          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1)
              setStatusFilter(e.target.value)
            }}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang bán</option>
            <option value="hidden">Không bán</option>
          </select>
          <button
            type="button"
            className="admin-outline-button"
            onClick={() => load(page, keyword, statusFilter)}
            disabled={loading}
          >
            {loading ? 'Đang tải...' : '↻ Làm mới'}
          </button>
          <span className="admin-result-count">Tổng: {total.toLocaleString('vi-VN')} sản phẩm</span>
        </form>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: 92 }}>MÃ SP</th>
                <th>SẢN PHẨM</th>
                <th>DANH MỤC</th>
                <th>GIÁ BÁN</th>
                <th>TỒN KHO</th>
                <th>TRẠNG THÁI</th>
                <th>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="7" className="table-message">Đang tải danh sách sản phẩm...</td></tr>}
              {!loading && products.length === 0 && <tr><td colSpan="7" className="table-message">Không tìm thấy sản phẩm phù hợp.</td></tr>}
              {!loading && products.map((p) => {
                const variants = Array.isArray(p.variants) ? p.variants : []
                const totalStock = variants.length > 0
                  ? variants.reduce((sum, v) => sum + Number(v.stock_quantity || 0), 0)
                  : Number(p.total_stock ?? 0)
                const imgUrl = getPrimaryImage(p)
                const isSelling = p.status === 'active'
                return (
                  <tr key={p.product_id}>
                    <td><b>#{p.product_id}</b></td>
                    <td>
                      <div className="product-cell">
                        <div className="product-thumb">
                          {imgUrl ? <img src={resolveMediaUrl(imgUrl)} alt={p.product_name} /> : (p.product_name || 'S').charAt(0)}
                        </div>
                        <div>
                          <button type="button" className="link-button" onClick={() => openEdit(p)}>
                            <b>{p.product_name}</b>
                          </button>
                          <small>{variants.length} biến thể</small>
                        </div>
                      </div>
                    </td>
                    <td><span className="admin-badge pink">{getCategoryName(p)}</span></td>
                    <td>
                      <b>{formatMoney(p.sale_price ?? p.base_price)}</b>
                      {p.sale_price != null && <small className="old-price">{formatMoney(p.base_price)}</small>}
                    </td>
                    <td className={totalStock <= 5 ? 'stock-low' : ''}><b>{totalStock}</b></td>
                    <td>
                      <select
                        className="role-select"
                        value={isSelling ? 'active' : 'hidden'}
                        onChange={(e) => handleQuickStatusToggle(p, e.target.value)}
                      >
                        <option value="active">Đang bán</option>
                        <option value="hidden">Không bán</option>
                      </select>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button type="button" onClick={() => setViewingProduct(p)}>Xem</button>
                        <button type="button" onClick={() => openEdit(p)}>Sửa</button>
                        <button type="button" onClick={() => setVariantProduct(p)}>+ Biến thể</button>
                        <button type="button" className="danger-link" onClick={() => handleDeleteProduct(p)}>Xóa</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <AdminPagination
          page={page}
          limit={limit}
          total={total}
          onPageChange={(nextPage) => setPage(nextPage)}
          label="sản phẩm"
        />
      </article>

      {viewingProduct && (
        <div className="admin-modal-backdrop" onClick={() => setViewingProduct(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-heading">
              <h2>Chi tiết sản phẩm #{viewingProduct.product_id}</h2>
              <button type="button" className="modal-close" onClick={() => setViewingProduct(null)}>×</button>
            </div>
            <div className="admin-detail-body">
              <p><b>Tên sản phẩm:</b> {viewingProduct.product_name}</p>
              <p><b>Danh mục:</b> {getCategoryName(viewingProduct)}</p>
              <p><b>Trạng thái:</b> {viewingProduct.status === 'active' ? 'Đang bán' : 'Không bán (ẩn)'}</p>
              <p>
                <b>Giá:</b> {formatMoney(viewingProduct.sale_price ?? viewingProduct.base_price)}
                {viewingProduct.sale_price != null && ` (giá gốc: ${formatMoney(viewingProduct.base_price)})`}
              </p>
              <p><b>Mô tả:</b> {viewingProduct.description || 'Chưa có mô tả.'}</p>

              {viewingImages.length > 0 && (
                <div className="admin-detail-images">
                  {viewingImages.map((img, idx) => (
                    <img
                      key={img.image_id ?? idx}
                      src={resolveMediaUrl(img.image_url)}
                      alt={viewingProduct.product_name}
                      style={{ width: 84, height: 84, objectFit: 'cover', borderRadius: 6 }}
                    />
                  ))}
                </div>
              )}

              {viewingVariants.length > 0 && (
                <table className="admin-table" style={{ marginTop: 12 }}>
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Size</th>
                      <th>Màu</th>
                      <th>Tồn kho</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewingVariants.map((v, idx) => (
                      <tr key={v.variant_id ?? v.sku ?? idx}>
                        <td>{v.sku || '-'}</td>
                        <td>{v.size || '-'}</td>
                        <td>{v.color || '-'}</td>
                        <td>{Number(v.stock_quantity || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-outline-button"
                onClick={() => {
                  const target = viewingProduct
                  setViewingProduct(null)
                  openEdit(target)
                }}
              >
                Chỉnh sửa
              </button>
              <button type="button" className="admin-primary-button" onClick={() => setViewingProduct(null)}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-heading">
              <h2>{editing ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}</h2>
              <button className="modal-close" onClick={() => setModalOpen(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <label>Tên sản phẩm
                <input required value={form.product_name} onChange={(e) => setForm({ ...form, product_name: e.target.value })} />
              </label>
              <div className="admin-form-row">
                <label>Danh mục
                  <select required value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
                    <option value="">-- Chọn danh mục --</option>
                    {categories.map((c) => (
                      <option key={c.category_id} value={c.category_id}>{c.name || c.category_name}</option>
                    ))}
                  </select>
                </label>
                <label>Trạng thái hiển thị
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="active">Đang bán</option>
                    <option value="hidden">Không bán (ẩn khỏi website user)</option>
                  </select>
                </label>
              </div>
              <div className="admin-form-row">
                <label>Giá gốc (VNĐ)
                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    placeholder="VD: 200.000"
                    value={form.base_price}
                    onChange={(e) => setForm({ ...form, base_price: formatPriceInput(e.target.value) })}
                  />
                </label>
                <label>Giá khuyến mãi (VNĐ)
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="VD: 150.000"
                    value={form.sale_price}
                    onChange={(e) => setForm({ ...form, sale_price: formatPriceInput(e.target.value) })}
                  />
                </label>
              </div>
              <label>Mô tả
                <textarea rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </label>
              <div className="admin-modal-actions">
                <button type="button" className="admin-outline-button" onClick={() => setModalOpen(false)}>Hủy</button>
                <button type="submit" className="admin-primary-button" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu sản phẩm'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {variantProduct && (
        <div className="admin-modal-backdrop" onClick={() => setVariantProduct(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-heading">
              <h2>Thêm biến thể · {variantProduct.product_name}</h2>
              <button className="modal-close" onClick={() => setVariantProduct(null)}>×</button>
            </div>
            <form onSubmit={handleAddVariant}>
              <div className="admin-form-row">
                <label>Kích cỡ (size)
                  <input required value={variantForm.size} onChange={(e) => setVariantForm({ ...variantForm, size: e.target.value })} />
                </label>
                <label>Màu sắc (color)
                  <input required value={variantForm.color} onChange={(e) => setVariantForm({ ...variantForm, color: e.target.value })} />
                </label>
              </div>
              <div className="admin-form-row">
                <label>Mã SKU
                  <input required value={variantForm.sku} onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })} />
                </label>
                <label>Tồn kho
                  <input required type="number" min="0" value={variantForm.stock_quantity} onChange={(e) => setVariantForm({ ...variantForm, stock_quantity: e.target.value })} />
                </label>
              </div>
              <div className="admin-modal-actions">
                <button type="button" className="admin-outline-button" onClick={() => setVariantProduct(null)}>Hủy</button>
                <button type="submit" className="admin-primary-button" disabled={saving}>{saving ? 'Đang lưu...' : 'Thêm biến thể'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
