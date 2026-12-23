import { useCallback, useEffect, useState } from 'react'
import {
  Ban,
  Camera,
  CheckCircle2,
  Crown,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import {
  deleteAdminUser,
  fetchAdminUsersManage,
  updateAdminUserAvatarUrl,
  updateAdminUserRole,
  updateAdminUserStatus,
  uploadAdminUserAvatar,
} from '../../services/admin/adminService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import { useAuth } from '../../contexts/AuthContext.jsx'
import {
  formatCurrency,
  formatDateOnly,
  formatNumber,
  formatTimeStamp,
} from '../../utils/adminLogMapper.js'
import AdminPagination from '../../components/admin/AdminPagination.jsx'

function UserAvatar({ user, size = '' }) {
  const url = user?.avatar_url ? resolveMediaUrl(user.avatar_url) : ''
  return (
    <div className={`admin-avatar ${size}`}>
      {url ? (
        <img src={url} alt={user.full_name} />
      ) : (
        (user?.full_name || 'U').charAt(0).toUpperCase()
      )}
    </div>
  )
}

export default function AdminUsers() {
  const { user: currentAdmin, refreshProfile } = useAuth()

  // Khối 1: Quản trị viên (Admin)
  const [admins, setAdmins] = useState([])
  const [loadingAdmins, setLoadingAdmins] = useState(true)

  // Khối 2: Khách hàng (Người dùng)
  const [customers, setCustomers] = useState([])
  const [totalCustomers, setTotalCustomers] = useState(0)
  const [summary, setSummary] = useState({
    total_users: 0,
    customer_count: 0,
    admin_count: 0,
    vip_count: 0,
    blocked_count: 0,
  })
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [searchInput, setSearchInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [vipFilter, setVipFilter] = useState('all') // all | vip | regular
  const [statusFilter, setStatusFilter] = useState('all') // all | active | blocked
  const [sort, setSort] = useState('newest')
  const [loadingCustomers, setLoadingCustomers] = useState(true)

  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')

  // Modal cập nhật ảnh đại diện
  const [avatarTarget, setAvatarTarget] = useState(null)
  const [avatarFile, setAvatarFile] = useState(null)
  const [avatarUrlInput, setAvatarUrlInput] = useState('')
  const [avatarPreview, setAvatarPreview] = useState('')
  const [savingAvatar, setSavingAvatar] = useState(false)

  const loadAdmins = useCallback(async () => {
    setLoadingAdmins(true)
    try {
      const res = await fetchAdminUsersManage({ role: 'admin', page: 1, limit: 200, sort: 'name_asc' })
      setAdmins(res?.items || [])
      if (res?.summary) setSummary(res.summary)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingAdmins(false)
    }
  }, [])

  const loadCustomers = useCallback(async () => {
    setLoadingCustomers(true)
    setError('')
    try {
      const res = await fetchAdminUsersManage({
        role: 'user',
        page,
        limit,
        vip: vipFilter,
        status: statusFilter,
        sort,
        keyword: keyword || undefined,
      })
      setCustomers(res?.items || [])
      setTotalCustomers(res?.total ?? 0)
      if (res?.summary) setSummary(res.summary)
      setLastUpdated(formatTimeStamp())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingCustomers(false)
    }
  }, [page, limit, vipFilter, statusFilter, sort, keyword])

  useEffect(() => {
    loadAdmins()
  }, [loadAdmins])

  useEffect(() => {
    loadCustomers()
  }, [loadCustomers])

  function handleRefresh() {
    loadAdmins()
    loadCustomers()
  }

  function handleSearchSubmit(e) {
    e.preventDefault()
    setPage(1)
    setKeyword(searchInput.trim())
  }

  async function handleRoleChange(target, nextRole) {
    if (target.role === nextRole) return
    const label = nextRole === 'admin' ? 'Quản trị viên' : 'Khách hàng'
    if (!window.confirm(`Thay đổi vai trò của "${target.full_name}" thành ${label}?`)) return
    setBusyId(target.user_id)
    setError('')
    setNotice('')
    try {
      await updateAdminUserRole(target.user_id, nextRole)
      setNotice(`Đã chuyển "${target.full_name}" sang vai trò ${label}.`)
      handleRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleToggleBlock(target) {
    const willBlock = target.is_active !== false
    const confirmText = willBlock
      ? `Khóa tài khoản "${target.full_name}" (Block)?\nNgười dùng vẫn xem được sản phẩm trên web nhưng KHÔNG THỂ thêm vào giỏ hoặc đặt hàng.`
      : `Mở khóa tài khoản "${target.full_name}" để cho phép đặt hàng trở lại?`
    if (!window.confirm(confirmText)) return

    setBusyId(target.user_id)
    setError('')
    setNotice('')
    try {
      await updateAdminUserStatus(target.user_id, !willBlock)
      setNotice(
        willBlock
          ? `Đã khóa tính năng đặt hàng của "${target.full_name}".`
          : `Đã mở khóa tài khoản "${target.full_name}".`
      )
      handleRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(target) {
    if (
      !window.confirm(
        `CẢNH BÁO: Bạn chắc chắn muốn XÓA VĨNH VIỄN tài khoản "${target.full_name}" (${target.email})?\nToàn bộ đơn hàng, đánh giá và bài viết liên quan cũng sẽ bị xóa.\n\nNếu chỉ muốn chặn đặt hàng, hãy chọn nút "Khóa" thay vì "Xóa".`
      )
    ) {
      return
    }
    setBusyId(target.user_id)
    setError('')
    setNotice('')
    try {
      await deleteAdminUser(target.user_id)
      setNotice(`Đã xóa vĩnh viễn tài khoản "${target.full_name}".`)
      handleRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  function openAvatarModal(target) {
    setAvatarTarget(target)
    setAvatarFile(null)
    setAvatarUrlInput(target.avatar_url || '')
    setAvatarPreview(target.avatar_url ? resolveMediaUrl(target.avatar_url) : '')
  }

  function handleAvatarFileChange(e) {
    const file = e.target.files?.[0] || null
    setAvatarFile(file)
    if (file) {
      const reader = new FileReader()
      reader.onload = () => setAvatarPreview(String(reader.result || ''))
      reader.readAsDataURL(file)
    }
  }

  async function submitAvatar(e) {
    e.preventDefault()
    if (!avatarTarget) return
    setSavingAvatar(true)
    setError('')
    setNotice('')
    try {
      if (avatarFile) {
        await uploadAdminUserAvatar(avatarTarget.user_id, avatarFile)
      } else {
        await updateAdminUserAvatarUrl(avatarTarget.user_id, avatarUrlInput.trim() || null)
      }
      setNotice(`Đã cập nhật ảnh đại diện cho "${avatarTarget.full_name}".`)
      if (currentAdmin?.user_id === avatarTarget.user_id) {
        refreshProfile().catch(() => {})
      }
      setAvatarTarget(null)
      handleRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setSavingAvatar(false)
    }
  }

  async function clearAvatar() {
    if (!avatarTarget) return
    setSavingAvatar(true)
    setError('')
    try {
      await updateAdminUserAvatarUrl(avatarTarget.user_id, null)
      setNotice(`Đã gỡ ảnh đại diện của "${avatarTarget.full_name}".`)
      if (currentAdmin?.user_id === avatarTarget.user_id) {
        refreshProfile().catch(() => {})
      }
      setAvatarTarget(null)
      handleRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setSavingAvatar(false)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">QUẢN LÝ CỬA HÀNG</p>
          <h1>Người dùng</h1>
          <p className="admin-subtitle">
            Tách biệt tài khoản Quản trị viên và Khách hàng · Hiển thị đầy đủ {formatNumber(summary.total_users)} tài khoản.
          </p>
        </div>
        <div className="admin-heading-actions">
          {lastUpdated && <span className="admin-updated-at">Cập nhật lúc {lastUpdated}</span>}
          <button
            type="button"
            className="admin-outline-button"
            onClick={handleRefresh}
            disabled={loadingAdmins || loadingCustomers}
          >
            <RefreshCw size={14} className={loadingAdmins || loadingCustomers ? 'admin-spin' : ''} /> Làm mới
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

      {/* THỐNG KÊ NHANH */}
      <div className="admin-stat-grid">
        <article className="admin-stat-card">
          <div className="stat-card-top">
            <span>Tổng tài khoản</span>
            <i className="stat-icon lavender"><Users size={17} /></i>
          </div>
          <strong>{formatNumber(summary.total_users)}</strong>
          <small>Toàn bộ tài khoản trong hệ thống</small>
        </article>
        <article className="admin-stat-card">
          <div className="stat-card-top">
            <span>Quản trị viên (Admin)</span>
            <i className="stat-icon pink"><ShieldCheck size={17} /></i>
          </div>
          <strong>{formatNumber(summary.admin_count)}</strong>
          <small>Quyền truy cập cổng quản trị</small>
        </article>
        <article className="admin-stat-card">
          <div className="stat-card-top">
            <span>Khách hàng VIP</span>
            <i className="stat-icon gold"><Crown size={17} /></i>
          </div>
          <strong>{formatNumber(summary.vip_count)}</strong>
          <small>≥ 3 đơn đã giao &amp; chi tiêu ≥ 2.000.000₫</small>
        </article>
        <article className="admin-stat-card">
          <div className="stat-card-top">
            <span>Đang bị khóa (Block)</span>
            <i className="stat-icon danger"><Ban size={17} /></i>
          </div>
          <strong>{formatNumber(summary.blocked_count)}</strong>
          <small>Chỉ xem sản phẩm, không thể đặt hàng</small>
        </article>
      </div>

      {/* KHỐI 1: QUẢN TRỊ VIÊN (ADMIN) */}
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2><ShieldCheck size={17} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: '#a85668' }} />Đội ngũ Quản trị viên ({admins.length})</h2>
            <p>Các tài khoản có quyền truy cập và quản lý hệ thống nội bộ Soléa</p>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>QUẢN TRỊ VIÊN</th>
                <th>SỐ ĐIỆN THOẠI</th>
                <th>NGÀY TẠO</th>
                <th>TRẠNG THÁI</th>
                <th>VAI TRÒ</th>
                <th>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loadingAdmins ? (
                <tr><td colSpan="6" className="table-message">Đang tải danh sách quản trị viên...</td></tr>
              ) : admins.length === 0 ? (
                <tr><td colSpan="6" className="table-message">Chưa có quản trị viên.</td></tr>
              ) : (
                admins.map((admin) => {
                  const isSelf = currentAdmin?.user_id === admin.user_id
                  const active = admin.is_active !== false
                  return (
                    <tr key={admin.user_id}>
                      <td>
                        <div className="user-cell">
                          <UserAvatar user={admin} />
                          <div>
                            <b>{admin.full_name} {isSelf && <span className="admin-badge pink">Bạn</span>}</b>
                            <small>{admin.email}</small>
                          </div>
                        </div>
                      </td>
                      <td>{admin.phone || '—'}</td>
                      <td>{formatDateOnly(admin.created_at)}</td>
                      <td>
                        <span className={`admin-badge ${active ? 'success' : 'danger'}`}>
                          {active ? 'Hoạt động' : 'Đã khóa'}
                        </span>
                      </td>
                      <td>
                        <select
                          className="role-select"
                          disabled={isSelf || busyId === admin.user_id}
                          value={admin.role}
                          onChange={(e) => handleRoleChange(admin, e.target.value)}
                        >
                          <option value="admin">Quản trị viên</option>
                          <option value="user">Hạ về Khách hàng</option>
                        </select>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button type="button" onClick={() => openAvatarModal(admin)}>
                            <Camera size={13} style={{ verticalAlign: 'text-bottom' }} /> Đổi ảnh
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              className="danger-link"
                              disabled={busyId === admin.user_id}
                              onClick={() => handleToggleBlock(admin)}
                            >
                              {active ? 'Khóa' : 'Mở khóa'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* KHỐI 2: KHÁCH HÀNG (NGƯỜI DÙNG) */}
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2><Users size={17} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: '#6b5b95' }} />Khách hàng ({formatNumber(summary.customer_count)})</h2>
            <p>Quản lý trạng thái hoạt động, phân hạng VIP, cập nhật ảnh đại diện và khóa/xóa tài khoản</p>
          </div>
        </div>

        <div className="admin-filter-pills">
          {[
            { id: 'all', label: 'Tất cả khách hàng', count: summary.customer_count },
            { id: 'vip', label: 'Khách VIP', count: summary.vip_count },
            { id: 'regular', label: 'Khách thường', count: Math.max(0, summary.customer_count - summary.vip_count) },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`admin-pill ${vipFilter === tab.id ? 'active' : ''}`}
              onClick={() => {
                setVipFilter(tab.id)
                setPage(1)
              }}
            >
              {tab.id === 'vip' && <Crown size={12} />}
              {tab.label}
              <span className="admin-pill-count">{formatNumber(tab.count)}</span>
            </button>
          ))}
        </div>

        <form className="admin-toolbar" onSubmit={handleSearchSubmit}>
          <label className="admin-search">
            <Search size={15} />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm tên, email, số điện thoại hoặc mã KH..."
            />
            {searchInput && (
              <button
                type="button"
                className="admin-search-clear"
                onClick={() => {
                  setSearchInput('')
                  setKeyword('')
                  setPage(1)
                }}
              >
                <X size={12} />
              </button>
            )}
          </label>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Lọc trạng thái"
          >
            <option value="all">Mọi trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="blocked">Đã khóa (Block)</option>
          </select>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value)
              setPage(1)
            }}
            aria-label="Sắp xếp"
          >
            <option value="newest">Mới đăng ký nhất</option>
            <option value="spent_desc">Chi tiêu cao nhất</option>
            <option value="orders_desc">Nhiều đơn giao nhất</option>
            <option value="name_asc">Tên A → Z</option>
          </select>

          <button type="submit" className="admin-primary-button">Tìm kiếm</button>
        </form>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>KHÁCH HÀNG</th>
                <th>SỐ ĐIỆN THOẠI</th>
                <th>PHÂN HẠNG</th>
                <th>CHI TIÊU &amp; ĐƠN</th>
                <th>TRẠNG THÁI</th>
                <th>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loadingCustomers ? (
                <tr><td colSpan="6" className="table-message">Đang tải danh sách khách hàng...</td></tr>
              ) : customers.length === 0 ? (
                <tr><td colSpan="6" className="table-message">Không tìm thấy khách hàng phù hợp.</td></tr>
              ) : (
                customers.map((user) => {
                  const active = user.is_active !== false
                  return (
                    <tr key={user.user_id}>
                      <td>
                        <div className="user-cell">
                          <UserAvatar user={user} />
                          <div>
                            <b>
                              {user.full_name}{' '}
                              {user.is_vip && (
                                <span className="admin-badge vip" title="Khách VIP: ≥ 3 đơn đã giao & ≥ 2.000.000₫">
                                  <Crown size={11} /> VIP
                                </span>
                              )}
                            </b>
                            <small>{user.email} · ND-{String(user.user_id).padStart(4, '0')}</small>
                          </div>
                        </div>
                      </td>
                      <td>{user.phone || '—'}</td>
                      <td>
                        <span className={`admin-badge ${user.is_vip ? 'vip' : 'muted'}`}>
                          {user.tier_name || 'Đồng'}
                        </span>
                      </td>
                      <td>
                        <b>{formatCurrency(user.total_spent)}</b>
                        <small>{user.completed_orders_count} đã giao / {user.order_count} tổng đơn</small>
                      </td>
                      <td>
                        {active ? (
                          <span className="admin-badge success">
                            <CheckCircle2 size={11} /> Hoạt động
                          </span>
                        ) : (
                          <span className="admin-badge danger" title="Chỉ xem sản phẩm, không đặt được đơn">
                            <Ban size={11} /> Đã khóa đặt hàng
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="table-actions">
                          <button type="button" onClick={() => openAvatarModal(user)}>
                            <Camera size={13} style={{ verticalAlign: 'text-bottom' }} /> Ảnh
                          </button>
                          <button
                            type="button"
                            className={active ? 'danger-link' : 'success-link'}
                            disabled={busyId === user.user_id}
                            onClick={() => handleToggleBlock(user)}
                          >
                            <Ban size={13} style={{ verticalAlign: 'text-bottom' }} /> {active ? 'Khóa' : 'Mở khóa'}
                          </button>
                          <button
                            type="button"
                            className="danger-link"
                            disabled={busyId === user.user_id}
                            onClick={() => handleDelete(user)}
                          >
                            <Trash2 size={13} style={{ verticalAlign: 'text-bottom' }} /> Xóa
                          </button>
                          <select
                            className="role-select"
                            disabled={busyId === user.user_id}
                            value={user.role}
                            onChange={(e) => handleRoleChange(user, e.target.value)}
                            aria-label={`Vai trò của ${user.full_name}`}
                          >
                            <option value="user">Khách hàng</option>
                            <option value="admin">Lên Admin</option>
                          </select>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <AdminPagination
          page={page}
          limit={limit}
          total={totalCustomers}
          label="khách hàng"
          pageSizeOptions={[20, 50, 100, 200]}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next)
            setPage(1)
          }}
        />
      </section>

      {/* MODAL CẬP NHẬT ẢNH ĐẠI DIỆN */}
      {avatarTarget && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => e.target === e.currentTarget && setAvatarTarget(null)}
        >
          <form className="admin-modal" onSubmit={submitAvatar}>
            <div className="admin-modal-heading">
              <div>
                <p className="admin-eyebrow">ẢNH ĐẠI DIỆN</p>
                <h2>Cập nhật avatar</h2>
                <p className="admin-subtitle">{avatarTarget.full_name} · {avatarTarget.email}</p>
              </div>
              <button type="button" className="modal-close" onClick={() => setAvatarTarget(null)}>×</button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 18 }}>
              <div className="admin-avatar lg">
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Xem trước" />
                ) : (
                  (avatarTarget.full_name || 'U').charAt(0).toUpperCase()
                )}
              </div>
              <div style={{ fontSize: 12, color: '#7b6b6e' }}>
                Tải file ảnh mới (JPEG, PNG, WEBP — tối đa 5MB) hoặc dán đường dẫn URL ảnh đại diện.
              </div>
            </div>

            <label>
              Tải ảnh từ máy tính
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatarFileChange} />
            </label>

            <label>
              Hoặc dán URL ảnh
              <input
                type="url"
                value={avatarUrlInput}
                onChange={(e) => {
                  setAvatarUrlInput(e.target.value)
                  setAvatarFile(null)
                  setAvatarPreview(e.target.value.trim())
                }}
                placeholder="https://..."
              />
            </label>

            <div className="admin-modal-actions">
              {avatarTarget.avatar_url && (
                <button
                  type="button"
                  className="admin-danger-button"
                  disabled={savingAvatar}
                  onClick={clearAvatar}
                  style={{ marginRight: 'auto' }}
                >
                  Gỡ ảnh
                </button>
              )}
              <button type="button" className="admin-outline-button" onClick={() => setAvatarTarget(null)}>Hủy</button>
              <button className="admin-primary-button" disabled={savingAvatar}>
                {savingAvatar ? 'Đang cập nhật...' : 'Lưu ảnh đại diện'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
