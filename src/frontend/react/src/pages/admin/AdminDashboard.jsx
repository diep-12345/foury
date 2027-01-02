import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Crown,
  DollarSign,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react'
import { fetchAdminDashboard } from '../../services/admin/adminService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import {
  ORDER_STATUS_META,
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatTimeStamp,
} from '../../utils/adminLogMapper.js'

const STATUS_ORDER = ['pending', 'confirmed', 'shipping', 'delivered', 'returned', 'cancelled']
const FALLBACK_COLORS = {
  pending: '#d9931a',
  confirmed: '#5b8fb8',
  shipping: '#4c7fa8',
  delivered: '#4b8f6d',
  returned: '#99898c',
  cancelled: '#c15650',
}

function toIsoDate(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function getPresetRange(preset) {
  const now = new Date()
  if (preset === 'today') {
    const iso = toIsoDate(now)
    return { from: iso, to: iso, groupBy: 'day' }
  }
  if (preset === '7d') {
    const start = new Date(now)
    start.setDate(start.getDate() - 6)
    return { from: toIsoDate(start), to: toIsoDate(now), groupBy: 'day' }
  }
  if (preset === '30d') {
    const start = new Date(now)
    start.setDate(start.getDate() - 29)
    return { from: toIsoDate(start), to: toIsoDate(now), groupBy: 'day' }
  }
  if (preset === 'this_month') {
    return {
      from: toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)),
      to: toIsoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
      groupBy: 'day',
    }
  }
  if (preset === 'this_year') {
    return { from: `${now.getFullYear()}-01-01`, to: `${now.getFullYear()}-12-31`, groupBy: 'month' }
  }
  return { from: '', to: '', groupBy: 'month' }
}

function RevenueChart({ points, groupBy, onPointClick, selectedPeriod, hasOrders, onResetAll }) {
  const [hoveredIdx, setHoveredIdx] = useState(null)
  const maxRev = useMemo(() => Math.max(1, ...points.map((p) => Number(p.revenue || 0))), [points])

  useEffect(() => {
    setHoveredIdx(null)
  }, [points, groupBy])

  if (!points.length) {
    return (
      <div className="admin-empty">
        <div>
          {hasOrders
            ? 'API chưa trả chuỗi time_series cho khoảng thời gian này.'
            : 'Chưa có dữ liệu đơn hàng trong khoảng thời gian đã chọn.'}
        </div>
        {onResetAll && (
          <button type="button" className="admin-text-button" style={{ marginTop: 8 }} onClick={onResetAll}>
            Xem tất cả thời gian
          </button>
        )}
      </div>
    )
  }

  const activeIdx =
    hoveredIdx != null ? hoveredIdx : selectedPeriod ? points.findIndex((p) => p.period === selectedPeriod) : points.length - 1
  const activePoint = activeIdx >= 0 ? points[activeIdx] : null

  const scrollRef = useRef(null)
  const dragStateRef = useRef({ active: false, startX: 0, startScrollLeft: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [scrollState, setScrollState] = useState({ left: false, right: false })

  const barCount = points.length
  const chartHeight = 250
  const padTop = 26
  const padBottom = 46
  const padLeft = 58
  const padRight = 18
  const stepWidth = groupBy === 'day' ? 56 : groupBy === 'month' ? 68 : 84
  const chartWidth = Math.max(680, padLeft + padRight + barCount * stepWidth)

  const syncScrollState = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    setScrollState({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    })
  }, [])

  useEffect(() => {
    syncScrollState()
  }, [points, groupBy, chartWidth, syncScrollState])

  function scrollByStep(dir) {
    const el = scrollRef.current
    if (!el) return
    el.scrollBy({ left: dir * Math.max(240, el.clientWidth * 0.65), behavior: 'smooth' })
  }

  function handleMouseDown(e) {
    const el = scrollRef.current
    if (!el || e.button !== 0) return
    dragStateRef.current = { active: true, startX: e.clientX, startScrollLeft: el.scrollLeft }
    setIsDragging(true)
  }

  function handleMouseMove(e) {
    const state = dragStateRef.current
    const el = scrollRef.current
    if (!state.active || !el) return
    el.scrollLeft = state.startScrollLeft - (e.clientX - state.startX)
  }

  function handleMouseUp() {
    if (!dragStateRef.current.active) return
    dragStateRef.current.active = false
    setIsDragging(false)
  }

  const plotHeight = chartHeight - padTop - padBottom
  const barWidth = Math.max(14, Math.min(38, stepWidth * 0.56))
  const yTicks = [0, 0.25, 0.5, 0.75, 1]

  const lineCoords = points.map((p, idx) => ({
    x: padLeft + idx * stepWidth + stepWidth / 2,
    y: padTop + plotHeight - (Number(p.revenue || 0) / maxRev) * plotHeight,
  }))
  const linePath = lineCoords.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ')

  return (
    <div>
      <div className="chart-scroll-shell">
        <button
          type="button"
          className="chart-nav-btn"
          onClick={() => scrollByStep(-1)}
          disabled={!scrollState.left}
          aria-label="Cuộn sang trái"
        >
          <ChevronLeft size={16} />
        </button>
        <div
          ref={scrollRef}
          className={`chart-svg-wrap ${isDragging ? 'is-dragging' : ''}`}
          onScroll={syncScrollState}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            style={{ width: `${chartWidth}px`, minWidth: `${chartWidth}px`, height: `${chartHeight}px`, display: 'block' }}
          >
          {yTicks.map((t) => {
            const y = padTop + plotHeight - t * plotHeight
            return (
              <g key={t}>
                <line x1={padLeft} y1={y} x2={chartWidth - padRight} y2={y} stroke="#f1e8ea" strokeDasharray={t === 0 ? undefined : '4 4'} />
                <text x={padLeft - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#9c8c90">
                  {formatCompactCurrency(maxRev * t)}
                </text>
              </g>
            )
          })}
          {points.map((p, idx) => {
            const rev = Number(p.revenue || 0)
            const h = Math.max(rev > 0 ? 3 : 0, (rev / maxRev) * plotHeight)
            const x = padLeft + idx * stepWidth + (stepWidth - barWidth) / 2
            const y = padTop + plotHeight - h
            const isSelected = p.period === selectedPeriod
            const isHovered = hoveredIdx === idx
            const showLabel = barCount <= 18 || idx % Math.ceil(barCount / 14) === 0 || idx === barCount - 1
            return (
              <g key={p.period} onMouseEnter={() => setHoveredIdx(idx)} onMouseLeave={() => setHoveredIdx(null)} onClick={() => onPointClick?.(p)} className="chart-bar-interactive">
                <rect x={padLeft + idx * stepWidth} y={padTop} width={stepWidth} height={plotHeight} fill="transparent" />
                <rect x={x} y={y} width={barWidth} height={h} rx="5" fill={isSelected ? '#a34e62' : isHovered ? '#c46f82' : '#dfa0ad'} />
                {showLabel && (
                  <text x={padLeft + idx * stepWidth + stepWidth / 2} y={chartHeight - 20} textAnchor="middle" fontSize="10" fill={isSelected || isHovered ? '#4c2c34' : '#958488'} fontWeight={isSelected || isHovered ? '700' : '500'}>
                    {p.label}
                  </text>
                )}
              </g>
            )
          })}
          {points.length > 1 && <path d={linePath} fill="none" stroke="#5b8fb8" strokeWidth="2" style={{ pointerEvents: 'none' }} />}
          {lineCoords.map((pt, idx) => (
            <circle key={`dot-${points[idx].period}`} cx={pt.x} cy={pt.y} r={hoveredIdx === idx || points[idx].period === selectedPeriod ? 4.5 : 2.8} fill="#fff" stroke="#5b8fb8" strokeWidth="2" style={{ pointerEvents: 'none' }} />
          ))}
        </svg>
      </div>
        <button
          type="button"
          className="chart-nav-btn"
          onClick={() => scrollByStep(1)}
          disabled={!scrollState.right}
          aria-label="Cuộn sang phải"
        >
          <ChevronRight size={16} />
        </button>
      </div>
      {activePoint && (
        <div className="chart-tooltip-bar">
          <div>Kỳ: <strong>{activePoint.label}</strong></div>
          <div>Doanh thu đã giao: <strong>{formatCurrency(activePoint.revenue)}</strong></div>
          <div>Tổng đơn: <strong>{formatNumber(activePoint.order_count)}</strong> · Đã giao: <strong>{formatNumber(activePoint.delivered_count)}</strong></div>
          <small style={{ color: '#8f7d81' }}>{groupBy === 'day' ? 'Chi tiết theo ngày' : 'Nhấp cột để drill-down'}</small>
        </div>
      )}
    </div>
  )
}

export default function AdminDashboard({ onNavigate }) {
  const [preset, setPreset] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [groupBy, setGroupBy] = useState('month')
  const [selectedPeriod, setSelectedPeriod] = useState('')
  const [showCustomFilter, setShowCustomFilter] = useState(false)
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')

  const loadDashboard = useCallback(async (params = {}) => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchAdminDashboard({
        from: (params.from ?? dateFrom) || undefined,
        to: (params.to ?? dateTo) || undefined,
        group_by: params.group_by ?? groupBy,
      })
      setDashboard(res)
      setLastUpdated(formatTimeStamp())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [dateFrom, dateTo, groupBy])

  useEffect(() => {
    loadDashboard({ from: dateFrom, to: dateTo, group_by: groupBy })
  }, [dateFrom, dateTo, groupBy, loadDashboard])

  function applyPreset(key) {
    const next = getPresetRange(key)
    setPreset(key)
    setSelectedPeriod('')
    setDateFrom(next.from)
    setDateTo(next.to)
    setGroupBy(next.groupBy)
    if (key !== 'custom') setShowCustomFilter(false)
  }

  function handleChartPointClick(point) {
    setSelectedPeriod(point.period)
    if (groupBy === 'year' && /^\d{4}$/.test(point.period)) {
      setPreset('custom'); setDateFrom(`${point.period}-01-01`); setDateTo(`${point.period}-12-31`); setGroupBy('month')
    } else if (groupBy === 'month' && /^\d{4}-\d{2}$/.test(point.period)) {
      const [y, m] = point.period.split('-').map(Number)
      setPreset('custom'); setDateFrom(toIsoDate(new Date(y, m - 1, 1))); setDateTo(toIsoDate(new Date(y, m, 0))); setGroupBy('day')
    }
  }

  const totalRevenue = dashboard?.revenue ?? 0
  const totalOrders = dashboard?.total_orders_count ?? 0
  const deliveredOrders = dashboard?.delivered_orders_count ?? dashboard?.order_count ?? 0
  const pendingOrders = dashboard?.pending_orders_count ?? 0
  const topProducts = dashboard?.top_products || []
  const lowStockProducts = dashboard?.low_stock_products || []
  const sortedOrdersByStatus = useMemo(() => {
    const list = dashboard?.orders_by_status || []
    return [...list].sort((a, b) => (STATUS_ORDER.indexOf(a.status) === -1 ? 99 : STATUS_ORDER.indexOf(a.status)) - (STATUS_ORDER.indexOf(b.status) === -1 ? 99 : STATUS_ORDER.indexOf(b.status)))
  }, [dashboard?.orders_by_status])
  const totalStatusOrders = Math.max(1, sortedOrdersByStatus.reduce((s, x) => s + Number(x.count || 0), 0))

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">TỔNG QUAN CỬA HÀNG</p>
          <h1>Chào mừng trở lại <span>✦</span></h1>
          <p className="admin-subtitle">
            {dateFrom || dateTo ? `Đang lọc: ${dateFrom || '...'} – ${dateTo || '...'}` : 'Số liệu tích lũy toàn bộ đơn hàng, sản phẩm và tài khoản Foury.'}
          </p>
        </div>
        <div className="admin-heading-actions">
          {lastUpdated && <span className="admin-updated-at">Cập nhật lúc {lastUpdated}</span>}
          <button type="button" className="admin-outline-button" onClick={() => loadDashboard()} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'admin-spin' : ''} />
            {loading ? 'Đang làm mới...' : 'Làm mới'}
          </button>
        </div>
      </div>

      {error && <div className="admin-alert error"><span>{error}</span><button onClick={() => setError('')}>×</button></div>}

      <section className="chart-filter-bar" aria-label="Bộ lọc thời gian">
        <div className="chart-preset-group">
          {[
            ['all', 'Tất cả'], ['today', 'Hôm nay'], ['7d', '7 ngày'],
            ['30d', '30 ngày'], ['this_month', 'Tháng này'], ['this_year', 'Năm nay'],
          ].map(([id, label]) => (
            <button key={id} type="button" className={`admin-pill ${preset === id ? 'active' : ''}`} onClick={() => applyPreset(id)}>
              {label}
            </button>
          ))}
          <button type="button" className={`admin-pill ${showCustomFilter || preset === 'custom' ? 'active' : ''}`} onClick={() => setShowCustomFilter((v) => !v)}>
            Tùy chọn
          </button>
        </div>
        {showCustomFilter && (
          <div className="chart-controls-right" style={{ width: '100%', justifyContent: 'flex-start' }}>
            <div className="admin-date-range">
              <input type="date" value={dateFrom} onChange={(e) => { setPreset('custom'); setSelectedPeriod(''); setDateFrom(e.target.value) }} />
              <span>–</span>
              <input type="date" value={dateTo} onChange={(e) => { setPreset('custom'); setSelectedPeriod(''); setDateTo(e.target.value) }} />
            </div>
            <div className="granularity-switch">
              {[['day', 'Ngày'], ['month', 'Tháng'], ['year', 'Năm']].map(([id, label]) => (
                <button key={id} type="button" className={groupBy === id ? 'active' : ''} onClick={() => setGroupBy(id)}>{label}</button>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="admin-stat-grid">
        <article className="admin-stat-card">
          <div className="stat-card-top"><span>Doanh thu đã giao</span><i className="stat-icon mint"><DollarSign size={17} /></i></div>
          <strong>{loading && !dashboard ? '—' : formatCurrency(totalRevenue)}</strong>
          <small>Tính trên <b>{formatNumber(deliveredOrders)}</b> đơn đã giao</small>
        </article>
        <article className="admin-stat-card is-clickable" onClick={() => onNavigate('orders')}>
          <div className="stat-card-top"><span>Tổng đơn hàng</span><i className="stat-icon peach"><ShoppingBag size={17} /></i></div>
          <strong>{loading && !dashboard ? '—' : formatNumber(totalOrders)}</strong>
          <small><b>{formatNumber(deliveredOrders)}</b> đã giao · <b>{formatNumber(pendingOrders)}</b> chờ xác nhận</small>
        </article>
        <article className="admin-stat-card is-clickable" onClick={() => onNavigate('products')}>
          <div className="stat-card-top"><span>Tổng sản phẩm</span><i className="stat-icon pink"><Package size={17} /></i></div>
          <strong>{loading && !dashboard ? '—' : formatNumber(dashboard?.total_products_count ?? 0)}</strong>
          <small><b>{formatNumber(dashboard?.active_products_count ?? 0)}</b> đang bán · <b>{formatNumber(dashboard?.inactive_products_count ?? 0)}</b> không bán</small>
        </article>
        <article className="admin-stat-card is-clickable" onClick={() => onNavigate('users')}>
          <div className="stat-card-top"><span>Tổng người dùng</span><i className="stat-icon lavender"><Users size={17} /></i></div>
          <strong>{loading && !dashboard ? '—' : formatNumber(dashboard?.total_users_count ?? 0)}</strong>
          <small><b>{formatNumber(dashboard?.customer_count ?? 0)}</b> khách · <b>{formatNumber(dashboard?.admin_count ?? 0)}</b> admin</small>
        </article>
      </div>

      {(pendingOrders > 0 || (dashboard?.pending_returns_count ?? 0) > 0 || (dashboard?.pending_blogs_count ?? 0) > 0) && (
        <div className="admin-stat-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <button type="button" className="admin-stat-card is-clickable" style={{ textAlign: 'left', padding: '13px 16px' }} onClick={() => onNavigate('orders', { status: 'pending' })}>
            <div className="stat-card-top"><span>Đơn hàng chờ xác nhận</span><span className="admin-badge warning">{formatNumber(pendingOrders)}</span></div>
          </button>
          <button type="button" className="admin-stat-card is-clickable" style={{ textAlign: 'left', padding: '13px 16px' }} onClick={() => onNavigate('returns', { status: 'pending' })}>
            <div className="stat-card-top"><span>Yêu cầu hoàn trả chờ duyệt</span><span className="admin-badge danger">{formatNumber(dashboard?.pending_returns_count ?? 0)}</span></div>
          </button>
          <button type="button" className="admin-stat-card is-clickable" style={{ textAlign: 'left', padding: '13px 16px' }} onClick={() => onNavigate('blog', { status: 'pending' })}>
            <div className="stat-card-top"><span>Bài viết chờ kiểm duyệt</span><span className="admin-badge info">{formatNumber(dashboard?.pending_blogs_count ?? 0)}</span></div>
          </button>
        </div>
      )}

      <div className="admin-dashboard-grid">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2><TrendingUp size={17} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: '#b36677' }} />Biểu đồ doanh thu theo {groupBy === 'year' ? 'năm' : groupBy === 'day' ? 'ngày' : 'tháng'}</h2>
              <p>Cột thể hiện doanh thu đơn đã giao.</p>
            </div>
            {(dateFrom || dateTo) && <button type="button" className="admin-text-button" onClick={() => applyPreset('all')}>Xóa lọc</button>}
          </div>
          <div className="chart-body">
            {loading && !dashboard ? <div className="admin-empty">Đang tải biểu đồ...</div> : (
              <RevenueChart points={dashboard?.time_series || []} groupBy={groupBy} selectedPeriod={selectedPeriod} onPointClick={handleChartPointClick} hasOrders={totalOrders > 0} onResetAll={dateFrom || dateTo ? () => applyPreset('all') : null} />
            )}
          </div>
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2><BarChart3 size={17} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: '#b36677' }} />Đơn hàng theo trạng thái</h2></div>
          </div>
          <div className="chart-body">
            <div className="status-bar-list">
              {sortedOrdersByStatus.map((row) => {
                const meta = ORDER_STATUS_META[row.status] || { label: row.status }
                const color = meta.color || FALLBACK_COLORS[row.status] || '#d48998'
                const pct = ((Number(row.count || 0) / totalStatusOrders) * 100).toFixed(1)
                return (
                  <button key={row.status} type="button" className="status-bar-row" onClick={() => onNavigate('orders', { status: row.status })}>
                    <div className="status-bar-meta"><span>{meta.label}</span><small><b>{formatNumber(row.count)}</b> ({pct}%)</small></div>
                    <div className="status-bar-track"><div className="status-bar-fill" style={{ width: `${Math.max(2, Number(pct))}%`, backgroundColor: color }} /></div>
                  </button>
                )
              })}
            </div>
          </div>
        </section>
      </div>

      <div className="admin-dashboard-grid">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2><Crown size={18} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: '#d9931a' }} />Top sản phẩm bán chạy</h2></div>
            <button type="button" className="admin-text-button" onClick={() => onNavigate('products')}>Tất cả <ArrowRight size={13} /></button>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th style={{ width: 60 }}>HẠNG</th><th>SẢN PHẨM</th><th>DANH MỤC</th><th style={{ textAlign: 'right' }}>ĐÃ BÁN</th><th style={{ textAlign: 'right' }}>DOANH THU</th></tr></thead>
              <tbody>
                {topProducts.map((item, idx) => {
                  const thumb = item.thumbnail_url || item.image_url || item.images?.[0]?.image_url
                  return (
                    <tr key={`${item.product_id || item.product_name}-${idx}`}>
                      <td><span className={`rank-badge ${idx < 3 ? `rank-${idx + 1}` : ''}`}>#{idx + 1}</span></td>
                      <td>
                        <div className="product-cell">
                          <div className="product-thumb">{thumb ? <img src={resolveMediaUrl(thumb)} alt={item.product_name} /> : (item.product_name || 'S').charAt(0).toUpperCase()}</div>
                          <div><b>{item.product_name}</b></div>
                        </div>
                      </td>
                      <td><span className="admin-badge pink">{item.category_name || 'Chưa phân loại'}</span></td>
                      <td style={{ textAlign: 'right' }}><b>{formatNumber(item.quantity)}</b></td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b>{formatCurrency(item.revenue)}</b></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2><AlertTriangle size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: '#c46c3a' }} />Cảnh báo tồn kho ({formatNumber(dashboard?.low_stock_count ?? 0)})</h2></div>
            <button type="button" className="admin-text-button" onClick={() => onNavigate('products')}>Quản lý <ArrowRight size={13} /></button>
          </div>
          {lowStockProducts.length ? (
            <div className="admin-table-wrap">
              <table className="admin-table admin-table-compact">
                <tbody>
                  {lowStockProducts.map((p) => {
                    const thumb = p.thumbnail_url || p.image_url || p.images?.[0]?.image_url
                    return (
                      <tr key={p.product_id}>
                        <td><div className="product-cell"><div className="product-thumb sm">{thumb ? <img src={resolveMediaUrl(thumb)} alt={p.name} /> : 'S'}</div><div><b>{p.name}</b><small>{p.category_name || 'Chưa phân loại'}</small></div></div></td>
                        <td><span className="admin-badge warning stock-low">Còn {p.total_stock}</span></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : <div className="admin-empty">Tất cả sản phẩm đang bán đều còn đủ tồn kho.</div>}
        </section>
      </div>
    </div>
  )
}
