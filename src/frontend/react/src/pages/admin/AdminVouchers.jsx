import { useEffect, useState } from 'react'
import {
  assignAdminVoucherUsers,
  createAdminVoucher,
  deleteAdminVoucher,
  fetchAdminMembershipTiers,
  fetchAdminUsersManage,
  fetchAdminVoucherUsers,
  fetchAdminVouchers,
  updateAdminVoucher,
} from '../../services/admin/adminService.js'
import AdminPagination from '../../components/admin/AdminPagination.jsx'

const EMPTY_FORM = {
  code: '',
  title: '',
  description: '',
  discount_type: 'percent',
  discount_value: '',
  min_order_amount: 0,
  max_discount_amount: '',
  usage_limit: '',
  min_tier_id: '',
  start_at: '',
  end_at: '',
  is_active: true,
}

const FALLBACK_TIER_NAMES = {
  1: 'Đồng',
  2: 'Bạc',
  3: 'Vàng',
  4: 'Kim cương',
}

function toInputDateTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function formatDateTimeShort(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getVoucherStatusInfo(v) {
  if (v.is_active === false) {
    return { label: 'Tạm ngưng', className: 'status-cancelled', key: 'inactive' }
  }
  const now = Date.now()
  const startMs = v.start_at ? new Date(v.start_at).getTime() : null
  const endMs = v.end_at ? new Date(v.end_at).getTime() : null

  if (endMs && now > endMs) {
    return { label: 'Hết hạn', className: 'status-cancelled', key: 'expired' }
  }
  if (v.usage_limit != null && Number(v.used_count ?? 0) >= Number(v.usage_limit)) {
    return { label: 'Hết lượt', className: 'status-cancelled', key: 'exhausted' }
  }
  if (startMs && now < startMs) {
    return { label: 'Chưa bắt đầu', className: 'status-pending', key: 'upcoming' }
  }
  return { label: 'Đang hoạt động', className: 'status-active', key: 'active' }
}

export default function AdminVouchers() {
  const [vouchers, setVouchers] = useState([])
  const [tiers, setTiers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [tierFilter, setTierFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingVoucher, setEditingVoucher] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [assignVoucher, setAssignVoucher] = useState(null)
  const [assignedUsers, setAssignedUsers] = useState([])
  const [candidateUsers, setCandidateUsers] = useState([])
  const [selectedUserIds, setSelectedUserIds] = useState([])
  const [userSearch, setUserSearch] = useState('')
  const [assignLoading, setAssignLoading] = useState(false)
  const [assignSaving, setAssignSaving] = useState(false)
  const [assignError, setAssignError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [voucherRes, tierRes] = await Promise.all([
        fetchAdminVouchers(),
        fetchAdminMembershipTiers().catch(() => []),
      ])
      const list = Array.isArray(voucherRes) ? voucherRes : voucherRes?.items ?? voucherRes?.data ?? []
      const tierList = Array.isArray(tierRes) ? tierRes : tierRes?.items ?? []
      tierList.sort((a, b) => Number(a.tier_level ?? 0) - Number(b.tier_level ?? 0))
      setVouchers(list)
      setTiers(tierList)
    } catch (err) {
      setError(err.message || 'Không tải được danh sách mã giảm giá.')
      setVouchers([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  useEffect(() => {
    setPage(1)
  }, [search, statusFilter, tierFilter])

  const getTierName = (tier) =>
    tier?.name || FALLBACK_TIER_NAMES[Number(tier?.tier_level)] || `Hạng #${tier?.tier_id}`

  const getTierLabel = (minTierId) => {
    if (minTierId == null) return 'Không phân hạng'
    const found = tiers.find((t) => Number(t.tier_id) === Number(minTierId))
    if (!found) return `Hạng #${minTierId}`
    return `Từ hạng ${getTierName(found)}`
  }

  function openCreate() {
    const now = new Date()
    const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
    setEditingVoucher(null)
    setForm({
      ...EMPTY_FORM,
      start_at: toInputDateTime(now.toISOString()),
      end_at: toInputDateTime(nextMonth.toISOString()),
    })
    setFormError('')
    setModalOpen(true)
  }

  function openEdit(v) {
    setEditingVoucher(v)
    setForm({
      code: v.code || '',
      title: v.title || '',
      description: v.description || '',
      discount_type: v.discount_type || 'percent',
      discount_value: v.discount_value ?? '',
      min_order_amount: v.min_order_amount ?? 0,
      max_discount_amount: v.max_discount_amount ?? '',
      usage_limit: v.usage_limit ?? '',
      min_tier_id: v.min_tier_id ?? '',
      start_at: toInputDateTime(v.start_at),
      end_at: toInputDateTime(v.end_at),
      is_active: v.is_active ?? true,
    })
    setFormError('')
    setModalOpen(true)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.code.trim()) {
      setFormError('Vui lòng nhập mã giảm giá.')
      return
    }
    if (!form.start_at || !form.end_at) {
      setFormError('Vui lòng chọn đầy đủ thời gian bắt đầu và kết thúc.')
      return
    }
    const startDate = new Date(form.start_at)
    const endDate = new Date(form.end_at)
    if (endDate <= startDate) {
      setFormError('Thời gian hết hạn phải sau thời gian bắt đầu.')
      return
    }
    if (form.discount_type === 'percent' && Number(form.discount_value) > 100) {
      setFormError('Voucher phần trăm không được vượt quá 100%.')
      return
    }

    setSaving(true)
    setFormError('')
    setNotice('')

    const payload = {
      code: form.code.trim().toUpperCase(),
      title: form.title.trim() || null,
      description: form.description.trim() || null,
      discount_type: form.discount_type,
      discount_value: Number(form.discount_value) || 0,
      min_order_amount: Number(form.min_order_amount) || 0,
      max_discount_amount: form.max_discount_amount === '' ? null : Number(form.max_discount_amount),
      usage_limit: form.usage_limit === '' ? null : Number(form.usage_limit),
      per_user_limit: 1,
      min_tier_id: form.min_tier_id === '' ? null : Number(form.min_tier_id),
      start_at: startDate.toISOString(),
      end_at: endDate.toISOString(),
      is_active: Boolean(form.is_active),
    }

    try {
      if (editingVoucher) {
        await updateAdminVoucher(editingVoucher.voucher_id ?? editingVoucher.id, payload)
        setNotice(`Đã cập nhật mã "${payload.code}".`)
      } else {
        await createAdminVoucher(payload)
        setNotice(`Đã tạo mã giảm giá "${payload.code}".`)
      }
      setModalOpen(false)
      await load()
    } catch (err) {
      setFormError(err.message || 'Không lưu được mã giảm giá.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(v) {
    const id = v.voucher_id ?? v.id
    if (!window.confirm(`Xóa mã giảm giá "${v.code}"?`)) return
    setError('')
    setNotice('')
    try {
      await deleteAdminVoucher(id)
      setNotice(`Đã xóa mã "${v.code}".`)
      await load()
    } catch (err) {
      setError(err.message || 'Không xóa được mã giảm giá.')
    }
  }

  async function openAssignModal(v) {
    const id = v.voucher_id ?? v.id
    setAssignVoucher(v)
    setSelectedUserIds([])
    setUserSearch('')
    setAssignError('')
    setAssignLoading(true)
    try {
      const [assignedRes, usersRes] = await Promise.all([
        fetchAdminVoucherUsers(id).catch(() => []),
        fetchAdminUsersManage({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
      ])
      setAssignedUsers(Array.isArray(assignedRes) ? assignedRes : [])
      setCandidateUsers(Array.isArray(usersRes?.items) ? usersRes.items : [])
    } catch (err) {
      setAssignError(err.message || 'Không tải được danh sách người dùng.')
    } finally {
      setAssignLoading(false)
    }
  }

  async function handleAssignSubmit(allEligible = false) {
    if (!assignVoucher) return
    const id = assignVoucher.voucher_id ?? assignVoucher.id
    setAssignSaving(true)
    setAssignError('')
    try {
      const res = await assignAdminVoucherUsers(
        id,
        allEligible ? { all_eligible_users: true } : { user_ids: selectedUserIds }
      )
      setNotice(
        `Đã cấp mã "${assignVoucher.code}" cho ${res?.assigned_count ?? 0} người dùng (bỏ qua ${res?.skipped_count ?? 0} đã có).`
      )
      await openAssignModal(assignVoucher)
    } catch (err) {
      setAssignError(err.message || 'Không cấp được mã giảm giá.')
    } finally {
      setAssignSaving(false)
    }
  }

  const filtered = vouchers.filter((v) => {
    const q = search.trim().toLowerCase()
    const matchCode =
      !q ||
      (v.code || '').toLowerCase().includes(q) ||
      (v.title || '').toLowerCase().includes(q)

    const statusInfo = getVoucherStatusInfo(v)
    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && statusInfo.key === 'active') ||
      (statusFilter === 'upcoming' && statusInfo.key === 'upcoming') ||
      (statusFilter === 'expired' && (statusInfo.key === 'expired' || statusInfo.key === 'exhausted')) ||
      (statusFilter === 'inactive' && statusInfo.key === 'inactive')

    const matchTier =
      tierFilter === 'all' ||
      (tierFilter === 'none' && v.min_tier_id == null) ||
      String(v.min_tier_id) === String(tierFilter)

    return matchCode && matchStatus && matchTier
  })

  const totalFiltered = filtered.length
  const totalPages = Math.max(1, Math.ceil(totalFiltered / limit))
  const currentPage = Math.min(page, totalPages)
  const pagedVouchers = filtered.slice((currentPage - 1) * limit, currentPage * limit)

  const filteredCandidates = candidateUsers.filter((u) => {
    const q = userSearch.trim().toLowerCase()
    if (!q) return true
    return `${u.full_name || ''} ${u.email || ''} ${u.user_id || ''}`.toLowerCase().includes(q)
  })

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <p className="admin-eyebrow">QUẢN LÝ CỬA HÀNG</p>
          <h1>Mã giảm giá</h1>
          <p className="admin-subtitle">
            Tạo, chỉnh sửa và theo dõi lượt sử dụng các mã khuyến mãi.
          </p>
        </div>
        <div className="admin-header-actions">
          <button type="button" className="admin-outline-button" onClick={load}>Làm mới</button>
          <button type="button" className="admin-primary-button" onClick={openCreate}>+ Thêm mã mới</button>
        </div>
      </div>

      {error && <div className="admin-alert error">{error}</div>}
      {notice && <div className="admin-alert success">{notice}</div>}

      <div className="admin-card">
        <div className="admin-toolbar voucher-toolbar">
          <input
            type="text"
            className="voucher-search-input"
            placeholder="Tìm theo mã hoặc tiêu đề voucher..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            className="voucher-filter-select"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="all">Tất cả hạng thành viên</option>
            <option value="none">Không phân hạng</option>
            {tiers.map((t) => (
              <option key={t.tier_id} value={t.tier_id}>
                Từ hạng {getTierName(t)}
              </option>
            ))}
          </select>

          <select
            className="voucher-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="upcoming">Chưa bắt đầu</option>
            <option value="expired">Hết hạn / Hết lượt</option>
            <option value="inactive">Tạm ngưng</option>
          </select>

          <span className="admin-result-count">
            Tổng: {totalFiltered.toLocaleString('vi-VN')} mã giảm giá
            {(search.trim() || statusFilter !== 'all' || tierFilter !== 'all') && vouchers.length !== totalFiltered
              ? ` / ${vouchers.length.toLocaleString('vi-VN')}`
              : ''}
          </span>
        </div>

        {loading ? (
          <p className="table-message">Đang tải danh sách mã giảm giá...</p>
        ) : pagedVouchers.length === 0 ? (
          <p className="table-message">Chưa có mã giảm giá nào phù hợp.</p>
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>MÃ VOUCHER</th>
                    <th>HẠNG ÁP DỤNG</th>
                    <th>MỨC GIẢM</th>
                    <th>ĐƠN TỐI THIỂU</th>
                    <th>LƯỢT DÙNG</th>
                    <th>THỜI GIAN ÁP DỤNG</th>
                    <th>TRẠNG THÁI</th>
                    <th>THAO TÁC</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedVouchers.map((v) => {
                    const id = v.voucher_id ?? v.id
                    const isPercent = v.discount_type === 'percent' || v.discount_type === 'percentage'
                    const st = getVoucherStatusInfo(v)
                    return (
                      <tr key={id}>
                        <td>
                          <b>{v.code}</b>
                          {v.title && <small style={{ display: 'block', color: '#7a6d70' }}>{v.title}</small>}
                        </td>
                        <td>
                          <span className="admin-badge pink">{getTierLabel(v.min_tier_id)}</span>
                        </td>
                        <td>
                          {isPercent
                            ? `${v.discount_value}%${v.max_discount_amount ? ` (tối đa ${Number(v.max_discount_amount).toLocaleString('vi-VN')}đ)` : ''}`
                            : `${Number(v.discount_value || 0).toLocaleString('vi-VN')}đ`}
                        </td>
                        <td>{Number(v.min_order_amount || 0).toLocaleString('vi-VN')}đ</td>
                        <td>
                          <b>{v.used_count ?? 0}</b> / {v.usage_limit ?? '∞'}
                        </td>
                        <td>
                          <div>{formatDateTimeShort(v.start_at)}</div>
                          <small style={{ color: '#7a6d70' }}>→ {formatDateTimeShort(v.end_at)}</small>
                        </td>
                        <td>
                          <span className={`status-badge ${st.className}`}>{st.label}</span>
                        </td>
                        <td>
                          <div className="table-actions">
                            <button type="button" onClick={() => openAssignModal(v)}>Cấp mã</button>
                            <button type="button" onClick={() => openEdit(v)}>Sửa</button>
                            <button type="button" className="danger-link" onClick={() => handleDelete(v)}>Xóa</button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <AdminPagination
              page={currentPage}
              limit={limit}
              total={totalFiltered}
              pageSizeOptions={[10, 20, 50, 100]}
              onPageChange={(nextPage) => setPage(nextPage)}
              onLimitChange={(nextLimit) => {
                setLimit(nextLimit)
                setPage(1)
              }}
            />
          </>
        )}
      </div>

      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="admin-modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-heading">
              <h3>{editingVoucher ? `Cập nhật mã: ${editingVoucher.code}` : 'Tạo mã giảm giá mới'}</h3>
            </div>

            {formError && <p className="form-error">{formError}</p>}

            <form onSubmit={handleSubmit} className="admin-form-grid">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label>
                  Mã giảm giá *
                  <input
                    type="text"
                    required
                    placeholder="VD: FOURY50K"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                  />
                </label>

                <label>
                  Hạng thành viên tối thiểu
                  <select
                    value={form.min_tier_id}
                    onChange={(e) => setForm({ ...form, min_tier_id: e.target.value })}
                  >
                    <option value="">Không phân hạng</option>
                    {tiers.map((t) => (
                      <option key={t.tier_id} value={t.tier_id}>
                        Từ hạng {getTierName(t)} trở lên
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                Tiêu đề hiển thị
                <input
                  type="text"
                  placeholder="VD: Ưu đãi thành viên Vàng"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label>
                  Loại giảm *
                  <select
                    value={form.discount_type}
                    onChange={(e) => setForm({ ...form, discount_type: e.target.value })}
                  >
                    <option value="percent">Phần trăm (%)</option>
                    <option value="fixed">Số tiền cố định (VNĐ)</option>
                  </select>
                </label>

                <label>
                  Giá trị giảm *
                  <input
                    type="number"
                    required
                    min="1"
                    max={form.discount_type === 'percent' ? 100 : undefined}
                    value={form.discount_value}
                    onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                  />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label>
                  Đơn tối thiểu (VNĐ)
                  <input
                    type="number"
                    min="0"
                    value={form.min_order_amount}
                    onChange={(e) => setForm({ ...form, min_order_amount: e.target.value })}
                  />
                </label>

                <label>
                  Giảm tối đa (VNĐ)
                  <input
                    type="number"
                    min="1"
                    placeholder="Bỏ trống nếu không giới hạn"
                    value={form.max_discount_amount}
                    onChange={(e) => setForm({ ...form, max_discount_amount: e.target.value })}
                  />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label>
                  Tổng lượt dùng tối đa
                  <input
                    type="number"
                    min="1"
                    placeholder="Bỏ trống = không giới hạn"
                    value={form.usage_limit}
                    onChange={(e) => setForm({ ...form, usage_limit: e.target.value })}
                  />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 22 }}>
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  />
                  Kích hoạt mã giảm giá
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label>
                  Bắt đầu áp dụng *
                  <input
                    type="datetime-local"
                    required
                    value={form.start_at}
                    onChange={(e) => setForm({ ...form, start_at: e.target.value })}
                  />
                </label>

                <label>
                  Hết hạn *
                  <input
                    type="datetime-local"
                    required
                    value={form.end_at}
                    onChange={(e) => setForm({ ...form, end_at: e.target.value })}
                  />
                </label>
              </div>

              <label>
                Mô tả
                <textarea
                  rows="2"
                  placeholder="Điều kiện áp dụng chi tiết..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </label>

              <div className="admin-modal-actions">
                <button type="button" className="admin-outline-button" onClick={() => setModalOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="admin-primary-button" disabled={saving}>
                  {saving ? 'Đang lưu...' : editingVoucher ? 'Lưu thay đổi' : 'Tạo mã'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {assignVoucher && (
        <div className="admin-modal-backdrop" onClick={() => setAssignVoucher(null)}>
          <div className="admin-modal" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-heading">
              <h3>Cấp mã giảm giá: {assignVoucher.code}</h3>
              <button type="button" className="modal-close" onClick={() => setAssignVoucher(null)}>×</button>
            </div>

            {assignError && <p className="form-error">{assignError}</p>}

            {assignLoading ? (
              <p className="table-message">Đang tải danh sách người dùng...</p>
            ) : (
              <>
                <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                  <input
                    type="text"
                    placeholder="Tìm tên, email hoặc ID người dùng..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="admin-outline-button"
                    disabled={assignSaving}
                    onClick={() => handleAssignSubmit(true)}
                  >
                    Cấp cho tất cả user đủ hạng
                  </button>
                </div>

                <div
                  style={{
                    maxHeight: 220,
                    overflowY: 'auto',
                    border: '1px solid #eee',
                    borderRadius: 8,
                    padding: 8,
                    marginBottom: 14,
                  }}
                >
                  {filteredCandidates.length === 0 ? (
                    <p className="table-message" style={{ margin: 0 }}>Không tìm thấy người dùng phù hợp.</p>
                  ) : (
                    filteredCandidates.map((u) => {
                      const checked = selectedUserIds.includes(u.user_id)
                      return (
                        <label
                          key={u.user_id}
                          style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedUserIds((prev) =>
                                e.target.checked ? [...prev, u.user_id] : prev.filter((id) => id !== u.user_id)
                              )
                            }}
                          />
                          <span>
                            #{u.user_id} · <b>{u.full_name || 'User'}</b> ({u.email}) — {u.tier_name || 'Đồng'}
                          </span>
                        </label>
                      )
                    })
                  )}
                </div>

                {assignedUsers.length > 0 && (
                  <div style={{ marginBottom: 12, fontSize: 13, color: '#6b5f62' }}>
                    Đã cấp cho: {assignedUsers.map((u) => u.email || `#${u.user_id}`).slice(0, 6).join(', ')}
                    {assignedUsers.length > 6 ? ` (+${assignedUsers.length - 6})` : ''}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <small>Đã cấp: <b>{assignedUsers.length}</b> người dùng</small>
                  <div className="admin-modal-actions" style={{ marginTop: 0 }}>
                    <button type="button" className="admin-outline-button" onClick={() => setAssignVoucher(null)}>
                      Đóng
                    </button>
                    <button
                      type="button"
                      className="admin-primary-button"
                      disabled={assignSaving || selectedUserIds.length === 0}
                      onClick={() => handleAssignSubmit(false)}
                    >
                      {assignSaving ? 'Đang cấp...' : `Cấp cho ${selectedUserIds.length} người đã chọn`}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
