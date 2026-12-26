import { useCallback, useEffect, useMemo, useState } from 'react'
import { Edit3, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react'
import {
  createAdminCategory,
  deleteAdminCategory,
  fetchAdminCategories,
  fetchAdminProducts,
  updateAdminCategory,
} from '../../services/admin/adminService.js'
import { formatNumber, formatTimeStamp } from '../../utils/adminLogMapper.js'

const emptyForm = { name: '', slug: '', is_active: true }

export default function AdminCategories() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [lastUpdated, setLastUpdated] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [catData, prodRes] = await Promise.all([
        fetchAdminCategories(),
        fetchAdminProducts({ page: 1, limit: 100 }).catch(() => null),
      ])
      const list = Array.isArray(catData) ? catData : catData?.items || []
      const products = Array.isArray(prodRes?.items) ? prodRes.items : []
      const countByCategory = new Map()
      for (const p of products) {
        const cid = p.category_id ?? p.category?.category_id ?? p.category?.id
        if (cid != null) {
          countByCategory.set(cid, (countByCategory.get(cid) || 0) + 1)
        }
      }
      const merged = list.map((row) => ({
        ...row,
        product_count:
          row.product_count ??
          row.products_count ??
          countByCategory.get(row.category_id) ??
          0,
      }))
      setRows(merged)
      setLastUpdated(formatTimeStamp())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((row) => {
      const matchesQ = !q || `${row.name} ${row.slug} ${row.category_id}`.toLowerCase().includes(q)
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && row.is_active) ||
        (statusFilter === 'inactive' && !row.is_active)
      return matchesQ && matchesStatus
    })
  }, [rows, query, statusFilter])

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setModalOpen(true)
  }

  function openEdit(row) {
    setEditing(row)
    setForm({
      name: row.name || '',
      slug: row.slug || '',
      is_active: Boolean(row.is_active),
    })
    setModalOpen(true)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || null,
      is_active: form.is_active,
    }
    try {
      if (editing) {
        await updateAdminCategory(editing.category_id, payload)
        setNotice(`Đã cập nhật danh mục "${payload.name}".`)
      } else {
        await createAdminCategory(payload)
        setNotice(`Đã tạo danh mục "${payload.name}".`)
      }
      setModalOpen(false)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(row) {
    setBusyId(row.category_id)
    setError('')
    setNotice('')
    try {
      await updateAdminCategory(row.category_id, { is_active: !row.is_active })
      setNotice(`Đã ${!row.is_active ? 'bật hiển thị' : 'ẩn'} danh mục "${row.name}".`)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(row) {
    if (!window.confirm(`Bạn chắc chắn muốn xóa danh mục "${row.name}"?`)) return
    setBusyId(row.category_id)
    setError('')
    setNotice('')
    try {
      await deleteAdminCategory(row.category_id)
      setNotice(`Đã xóa danh mục "${row.name}".`)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const activeCount = rows.filter((r) => r.is_active).length
  const inactiveCount = rows.length - activeCount
  const totalProductsInCategories = rows.reduce(
    (sum, r) => sum + Number(r.product_count || 0),
    0
  )



  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">QUẢN LÝ CỬA HÀNG</p>
          <h1>Danh mục sản phẩm</h1>
          <p className="admin-subtitle">Quản lý đầy đủ thêm, sửa, bật/tắt hiển thị và xóa danh mục sản phẩm.</p>
        </div>
        <div className="admin-heading-actions">
          {lastUpdated && <span className="admin-updated-at">Cập nhật lúc {lastUpdated}</span>}
          <button type="button" className="admin-outline-button" onClick={load} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'admin-spin' : ''} /> Làm mới
          </button>
          <button type="button" className="admin-primary-button" onClick={openCreate}>
            <Plus size={15} /> Thêm danh mục
          </button>
        </div>
      </div>

      {notice && (
        <div className="admin-alert success">
          <span>{notice}</span>
          <button onClick={() => setNotice('')}>×</button>
        </div>
      )}
      {error && (
        <div className="admin-alert error">
          <span>{error}</span>
          <button onClick={() => setError('')}>×</button>
        </div>
      )}

      <div className="admin-stat-grid">
        <article className="admin-stat-card">
          <div className="stat-card-top"><span>Tổng danh mục</span></div>
          <strong>{formatNumber(rows.length)}</strong>
        </article>
        <article className="admin-stat-card">
          <div className="stat-card-top"><span>Đang hiển thị</span></div>
          <strong>{formatNumber(activeCount)}</strong>
        </article>
        <article className="admin-stat-card">
          <div className="stat-card-top"><span>Đang ẩn</span></div>
          <strong>{formatNumber(inactiveCount)}</strong>
        </article>
        <article className="admin-stat-card">
          <div className="stat-card-top"><span>Tổng sản phẩm</span></div>
          <strong>{formatNumber(totalProductsInCategories)}</strong>
        </article>
      </div>

      <section className="admin-panel">
        <div className="admin-filter-pills">
          {[
            { id: 'all', label: 'Tất cả', count: rows.length },
            { id: 'active', label: 'Đang hiển thị', count: activeCount },
            { id: 'inactive', label: 'Đang ẩn', count: inactiveCount },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`admin-pill ${statusFilter === tab.id ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab.id)}
            >
              {tab.label}
              <span className="admin-pill-count">{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={15} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo tên hoặc đường dẫn danh mục..."
            />
            {query && (
              <button
                type="button"
                className="admin-search-clear"
                onClick={() => setQuery('')}
                aria-label="Xóa từ khóa"
              >
                <X size={12} />
              </button>
            )}
          </label>
          <span className="admin-result-count">{filtered.length} danh mục</span>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>MÃ</th>
                <th>TÊN DANH MỤC</th>
                <th>ĐƯỜNG DẪN (SLUG)</th>
                <th>SỐ SẢN PHẨM</th>
                <th>TRẠNG THÁI</th>
                <th>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" className="table-message">Đang tải danh mục...</td></tr>
              ) : filtered.length ? (
                filtered.map((row) => (
                  <tr key={row.category_id}>
                    <td>DM-{String(row.category_id).padStart(3, '0')}</td>
                    <td><b>{row.name}</b></td>
                    <td><code style={{ color: '#8f6b74', fontSize: 11 }}>{row.slug}</code></td>
                    <td><b>{formatNumber(row.product_count ?? 0)}</b> sản phẩm</td>
                    <td>
                      <button
                        type="button"
                        className="status-toggle-btn"
                        disabled={busyId === row.category_id}
                        onClick={() => toggleActive(row)}
                        title="Nhấp để bật/tắt hiển thị"
                      >
                        <span className={`admin-badge ${row.is_active ? 'success' : 'muted'}`}>
                          {row.is_active ? 'Đang hiển thị' : 'Đang ẩn'}
                        </span>
                      </button>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button type="button" onClick={() => openEdit(row)}>
                          <Edit3 size={13} style={{ verticalAlign: 'text-bottom' }} /> Sửa
                        </button>
                        <button
                          type="button"
                          className="danger-link"
                          disabled={busyId === row.category_id}
                          onClick={() => handleDelete(row)}
                        >
                          <Trash2 size={13} style={{ verticalAlign: 'text-bottom' }} /> Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan="6" className="table-message">Chưa có danh mục phù hợp.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="admin-table-foot">
          Đã kết nối đầy đủ API quản trị danh mục (<code>GET/POST/PATCH/DELETE /api/admin/categories</code>).
        </div>
      </section>

      {modalOpen && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => e.target === e.currentTarget && setModalOpen(false)}
        >
          <form className="admin-modal" onSubmit={handleSubmit}>
            <div className="admin-modal-heading">
              <div>
                <p className="admin-eyebrow">DANH MỤC SẢN PHẨM</p>
                <h2>{editing ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}</h2>
              </div>
              <button type="button" className="modal-close" onClick={() => setModalOpen(false)}>×</button>
            </div>
            <label>
              Tên danh mục
              <input
                required
                minLength="2"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="VD: Áo sơ mi, Quần jeans, Váy đầm..."
              />
            </label>
            <label>
              Đường dẫn (slug — để trống để tự tạo từ tên)
              <input
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="VD: ao-so-mi"
              />
            </label>
            <label className="admin-checkbox-label">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              />
              Hiển thị danh mục trên cửa hàng
            </label>
            <div className="admin-modal-actions">
              <button type="button" className="admin-outline-button" onClick={() => setModalOpen(false)}>Hủy</button>
              <button className="admin-primary-button" disabled={saving}>
                {saving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Tạo danh mục'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
