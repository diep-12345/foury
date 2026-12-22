import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { fetchAdminLogs } from '../../services/admin/adminService.js'
import AdminPagination from '../../components/admin/AdminPagination.jsx'
import {
  formatActionLabel,
  formatActorDisplay,
  formatDateTime,
  formatNumber,
  formatTargetLabel,
  formatTimeStamp,
} from '../../utils/adminLogMapper.js'

const ACTION_OPTIONS = [
  'APPROVE_RETURN',
  'REJECT_RETURN',
  'UPDATE_RETURN_STATUS',
  'REFUND_RETURN',
  'UPDATE_STOCK',
  'CREATE_PRODUCT',
  'UPDATE_PRODUCT',
  'DELETE_PRODUCT',
  'UPDATE_ORDER_STATUS',
  'CREATE_VOUCHER',
  'UPDATE_VOUCHER',
  'DELETE_VOUCHER',
  'UPDATE_USER_ROLE',
  'REVIEW_MEMBERSHIP',
]

function formatDetails(log) {
  const details = log?.details ?? log?.metadata ?? log?.payload
  if (!details) return '—'
  if (typeof details === 'string') return details || '—'
  try {
    const entries = Object.entries(details)
    if (!entries.length) return '—'
    return entries.map(([k, v]) => `${k}: ${String(v)}`).join(' · ')
  } catch {
    return '—'
  }
}

export default function AdminLogs() {
  const [logs, setLogs] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)

  const [actionInput, setActionInput] = useState('')
  const [actorInput, setActorInput] = useState('')
  const [filters, setFilters] = useState({ action: '', actor_id: '' })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')

  const loadLogs = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchAdminLogs({
        page,
        limit,
        ...(filters.action ? { action: filters.action } : {}),
        ...(filters.actor_id ? { actor_id: filters.actor_id } : {}),
      })
      const items = Array.isArray(res) ? res : res?.items ?? []
      setLogs(items)
      setTotal(Number(res?.total ?? items.length))
      setLastUpdated(formatTimeStamp())
    } catch (err) {
      setError(err?.message || 'Không tải được nhật ký hoạt động.')
      setLogs([])
    } finally {
      setLoading(false)
    }
  }, [page, limit, filters])

  useEffect(() => {
    loadLogs()
  }, [loadLogs])

  function handleFilterSubmit(e) {
    e.preventDefault()
    setPage(1)
    setFilters({
      action: actionInput,
      actor_id: actorInput.trim(),
    })
  }

  function handleReset() {
    setActionInput('')
    setActorInput('')
    setFilters({ action: '', actor_id: '' })
    setPage(1)
  }

  return (
    <section className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">HỆ THỐNG</p>
          <h1>Nhật ký <span>hoạt động</span></h1>
          <p className="admin-subtitle">
            Theo dõi lịch sử thao tác quản trị trên toàn bộ hệ thống Soléa.
          </p>
        </div>
        <div className="admin-heading-actions">
          {lastUpdated && (
            <span className="admin-updated-at">Cập nhật lúc {lastUpdated}</span>
          )}
          <button
            type="button"
            className="admin-outline-button"
            onClick={loadLogs}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'admin-spin' : ''} /> Làm mới
          </button>
        </div>
      </div>

      {error && (
        <div className="admin-alert error">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}>×</button>
        </div>
      )}

      <article className="admin-panel">
        <form className="admin-toolbar" onSubmit={handleFilterSubmit}>
          <select
            value={actionInput}
            onChange={(e) => setActionInput(e.target.value)}
            aria-label="Lọc theo hành động"
          >
            <option value="">Tất cả hành động</option>
            {ACTION_OPTIONS.map((action) => (
              <option key={action} value={action}>
                {formatActionLabel(action)}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={actorInput}
            onChange={(e) => setActorInput(e.target.value)}
            placeholder="Mã người thực hiện (ID)..."
            style={{
              height: 37,
              border: '1px solid #eee7e8',
              borderRadius: 8,
              padding: '0 11px',
              fontSize: 12,
              minWidth: 180,
            }}
          />

          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value))
              setPage(1)
            }}
            aria-label="Số dòng mỗi trang"
          >
            <option value={20}>20 dòng / trang</option>
            <option value={50}>50 dòng / trang</option>
            <option value={100}>100 dòng / trang</option>
          </select>

          <button type="submit" className="admin-primary-button" disabled={loading}>
            Lọc
          </button>
          <button type="button" className="admin-outline-button" onClick={handleReset}>
            Đặt lại
          </button>

          <span className="admin-result-count">
            Tổng: {formatNumber(total)} bản ghi
          </span>
        </form>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>THỜI GIAN</th>
                <th>NGƯỜI THỰC HIỆN</th>
                <th>HÀNH ĐỘNG</th>
                <th>PHÂN MỤC DỮ LIỆU</th>
                <th>MÃ ĐỐI TƯỢNG</th>
                <th>CHI TIẾT</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="table-message">
                    Đang tải nhật ký hoạt động...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan="6" className="table-message">
                    Không có bản ghi nhật ký phù hợp.
                  </td>
                </tr>
              ) : (
                logs.map((log, idx) => {
                  const actor = formatActorDisplay(log)
                  const targetId =
                    log.target_id ?? log.entity_id ?? log.record_id ?? null
                  const detailText = formatDetails(log)

                  return (
                    <tr key={log.log_id ?? log.id ?? idx}>
                      <td>{formatDateTime(log.created_at ?? log.timestamp)}</td>
                      <td>
                        <b>{actor.name}</b>
                        <small>{actor.subLabel}</small>
                      </td>
                      <td>
                        <span className="admin-badge info" title={log.action}>
                          {formatActionLabel(log.action)}
                        </span>
                      </td>
                      <td>
                        {formatTargetLabel(log.target_table ?? log.target_type)}
                      </td>
                      <td>
                        <b>{targetId ? `#${targetId}` : '—'}</b>
                      </td>
                      <td title={detailText === '—' ? undefined : detailText}>
                        {detailText}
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
          total={total}
          label="bản ghi"
          pageSizeOptions={[20, 50, 100]}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next)
            setPage(1)
          }}
        />
      </article>
    </section>
  )
}
