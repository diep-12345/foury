import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Crown,
  DollarSign,
  FolderKanban,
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

function toIsoDate(d) {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getPresetRange(preset) {
  const now = new Date()
  if (preset === 'today') {
    const iso = toIsoDate(now)
    return { from: iso, to: iso, group_by: 'day' }
  }
  if (preset === '7d') {
    const start = new Date(now)
    start.setDate(start.getDate() - 6)
    return { from: toIsoDate(start), to: toIsoDate(now), group_by: 'day' }
  }
  if (preset === '30d') {
    const start = new Date(now)
    start.setDate(start.getDate() - 29)
    return { from: toIsoDate(start), to: toIsoDate(now), group_by: 'day' }
  }
  if (preset === 'this_month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1)
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    return { from: toIsoDate(start), to: toIsoDate(end), group_by: 'day' }
  }
  if (preset === 'this_year') {
    return {
      from: `${now.getFullYear()}-01-01`,
      to: `${now.getFullYear()}-12-31`,
      group_by: 'month',
    }
  }
  return { from: '', to: '', group_by: 'month' }
}

function RevenueChart({ points, groupBy, onPointClick, selectedPeriod }) {
  const [hoveredIdx, setHoveredIdx] = useState(null)

  const maxRev = useMemo(
    () => Math.max(1, ...points.map((p) => Number(p.revenue || 0))),
    [points]
  )
  const activeIdx = hoveredIdx != null
    ? hoveredIdx
    : selectedPeriod
      ? points.findIndex((p) => p.period === selectedPeriod)
      : points.length - 1
  const activePoint = activeIdx >= 0 ? points[activeIdx] : null

  if (!points.length) {
    return <div className="admin-empty">Chưa có dữ liệu đơn hàng trong khoảng thời gian đã chọn.</div>
  }

  const barCount = points.length
  const chartHeight = 250
  const padTop = 26
  const padBottom = 46
  const padLeft = 58
  const padRight = 18
  const stepWidth = Math.max(46, Math.min(82, Math.floor(720 / Math.max(1, barCount))))
  const chartWidth = Math.max(660, padLeft + padRight + barCount * stepWidth)
  const plotHeight = chartHeight - padTop - padBottom
  const barWidth = Math.max(14, Math.min(38, stepWidth * 0.56))

  const yTicks = [0, 0.25, 0.5, 0.75, 1]

  const lineCoords = points.map((p, idx) => {
    const rev = Number(p.revenue || 0)
    const x = padLeft + idx * stepWidth + stepWidth / 2
    const y = padTop + plotHeight - (rev / maxRev) * plotHeight
    return { x, y }
  })
  const linePath = lineCoords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ')

  return (
    <div>
      <div className="chart-svg-wrap">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          style={{ width: '100%', minWidth: Math.min(chartWidth, 620), height: 'auto', display: 'block' }}
          role="img"
          aria-label="Biểu đồ doanh thu theo thời gian"
        >
          {yTicks.map((t) => {
            const y = padTop + plotHeight - t * plotHeight
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={chartWidth - padRight}
                  y2={y}
                  stroke="#f1e8ea"
                  strokeDasharray={t === 0 ? undefined : '4 4'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="#9c8c90"
                >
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
              <g
                key={p.period}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => onPointClick?.(p)}
                className="chart-bar-interactive"
              >
                <rect
                  x={padLeft + idx * stepWidth}
                  y={padTop}
                  width={stepWidth}
                  height={plotHeight}
                  fill="transparent"
                />
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={h}
                  rx="5"
                  fill={isSelected ? '#a34e62' : isHovered ? '#c46f82' : '#dfa0ad'}
                />
                {showLabel && (
                  <text
                    x={padLeft + idx * stepWidth + stepWidth / 2}
                    y={chartHeight - 20}
                    textAnchor="middle"
                    fontSize="10"
                    fill={isSelected || isHovered ? '#4c2c34' : '#958488'}
                    fontWeight={isSelected || isHovered ? '700' : '500'}
                  >
                    {p.label}
                  </text>
                )}
              </g>
            )
          })}

          {points.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#5b8fb8"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ pointerEvents: 'none' }}
            />
          )}

          {lineCoords.map((pt, idx) => (
            <circle
              key={`dot-${points[idx].period}`}
              cx={pt.x}
              cy={pt.y}
              r={hoveredIdx === idx || points[idx].period === selectedPeriod ? 4.5 : 2.8}
              fill="#fff"
              stroke="#5b8fb8"
              strokeWidth="2"
              style={{ pointerEvents: 'none' }}
            />
          ))}
        </svg>
      </div>

      {activePoint && (
        <div className="chart-tooltip-bar">
          <div>
            Kỳ: <strong>{activePoint.label}</strong>
          </div>
          <div>
            Doanh thu đã giao: <strong>{formatCurrency(activePoint.revenue)}</strong>
          </div>
          <div>
            Tổng đơn: <strong>{formatNumber(activePoint.order_count)}</strong> · Đã giao:{' '}
            <strong>{formatNumber(activePoint.delivered_count)}</strong>
          </div>
          <small style={{ color: '#8f7d81' }}>
            {groupBy === 'year'
              ? 'Nhấp cột để xem từng tháng'
              : groupBy === 'month'
                ? 'Nhấp cột để xem từng ngày'
                : 'Đang xem chi tiết theo ngày'}
          </small>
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
  const [selectedYear, setSelectedYear] = useState('')
  const [selectedMonth, setSelectedMonth] = useState('')
  const [selectedPeriod, setSelectedPeriod] = useState('')

  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')

  const loadDashboard = useCallback(async (params = {}) => {
    const reqFrom = params.from ?? dateFrom
    const reqTo = params.to ?? dateTo
    const reqGroup = params.group_by ?? groupBy
    setLoading(true)
    setError('')
    try {
      const res = await fetchAdminDashboard({
        from: reqFrom || undefined,
        to: reqTo || undefined,
        group_by: reqGroup,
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
    setPreset(key)
    setSelectedPeriod('')
    setSelectedYear('')
    setSelectedMonth('')
    const next = getPresetRange(key)
    setDateFrom(next.from)
    setDateTo(next.to)
    setGroupBy(next.group_by)
  }

  function applyYearMonth(year, month) {
    setSelectedYear(year)
    setSelectedMonth(month)
    setSelectedPeriod('')
    if (!year) {
      setPreset('all')
      setDateFrom('')
      setDateTo('')
      setGroupBy('month')
      return
    }
    setPreset('custom')
    if (!month) {
      setDateFrom(`${year}-01-01`)
      setDateTo(`${year}-12-31`)
      setGroupBy('month')
    } else {
      const y = Number(year)
      const m = Number(month)
      const start = new Date(y, m - 1, 1)
      const end = new Date(y, m, 0)
      setDateFrom(toIsoDate(start))
      setDateTo(toIsoDate(end))
      setGroupBy('day')
    }
  }

  function handleChartPointClick(point) {
    setSelectedPeriod(point.period)
    if (groupBy === 'year' && /^\d{4}$/.test(point.period)) {
      applyYearMonth(point.period, '')
    } else if (groupBy === 'month' && /^\d{4}-\d{2}$/.test(point.period)) {
      const [y, m] = point.period.split('-')
      applyYearMonth(y, String(Number(m)))
    }
  }

  const totalRevenue = dashboard?.revenue ?? 0
  const totalOrders = dashboard?.total_orders_count ?? 0
  const deliveredOrders = dashboard?.delivered_orders_count ?? dashboard?.order_count ?? 0
  const pendingOrders = dashboard?.pending_orders_count ?? 0
  const totalProducts = dashboard?.total_products_count ?? 0
  const activeProducts = dashboard?.active_products_count ?? 0
  const inactiveProducts = dashboard?.inactive_products_count ?? 0
  const totalUsers = dashboard?.total_users_count ?? 0
  const customerCount = dashboard?.customer_count ?? 0
  const adminCount = dashboard?.admin_count ?? 0
  const vipUsers = dashboard?.vip_users_count ?? 0
  const topProducts = dashboard?.top_products || []
  const lowStockProducts = dashboard?.low_stock_products || []
  const ordersByStatus = dashboard?.orders_by_status || []
  const categoryStats = dashboard?.category_stats || []
  const availableYears = dashboard?.available_years || []
  const maxCategoryRevenue = Math.max(1, ...categoryStats.map((c) => Number(c.revenue || 0)))
  const totalStatusOrders = Math.max(1, ordersByStatus.reduce((s, x) => s + Number(x.count || 0), 0))

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">TỔNG QUAN CỬA HÀNG</p>
          <h1>Chào mừng trở lại <span>✦</span></h1>
          <p className="admin-subtitle">
            Số liệu thời gian thực từ toàn bộ đơn hàng, sản phẩm và tài khoản Soléa.
          </p>
        </div>
        <div className="admin-heading-actions">
          {lastUpdated && <span className="admin-updated-at">Cập nhật lúc {lastUpdated}</span>}
          <button
            type="button"
            className="admin-outline-button"
            onClick={() => loadDashboard()}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'admin-spin' : ''} />
            {loading ? 'Đang làm mới...' : 'Làm mới'}
          </button>
        </div>
      </div>

      {error && (
        <div className="admin-alert error">
          <span>Không thể tải dữ liệu tổng quan: {error}</span>
          <button onClick={() => setError('')}>×</button>
        </div>
      )}

      {/* BỘ LỌC THỜI GIAN TƯƠNG TÁC */}
      <section className="chart-filter-bar" aria-label="Bộ lọc thời gian thống kê">
        <div className="chart-preset-group">
          {[
            { id: 'all', label: 'Tất cả' },
            { id: 'today', label: 'Hôm nay' },
            { id: '7d', label: '7 ngày' },
            { id: '30d', label: '30 ngày' },
            { id: 'this_month', label: 'Tháng này' },
            { id: 'this_year', label: 'Năm nay' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-pill ${preset === item.id ? 'active' : ''}`}
              onClick={() => applyPreset(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="chart-controls-right">
          <select
            value={selectedYear}
            onChange={(e) => applyYearMonth(e.target.value, selectedMonth)}
            aria-label="Chọn năm"
          >
            <option value="">Tất cả năm</option>
            {availableYears.map((y) => (
              <option key={y} value={String(y)}>Năm {y}</option>
            ))}
          </select>

          <select
            value={selectedMonth}
            disabled={!selectedYear}
            onChange={(e) => applyYearMonth(selectedYear, e.target.value)}
            aria-label="Chọn tháng"
          >
            <option value="">Cả năm</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={String(m)}>Tháng {m}</option>
            ))}
          </select>

          <div className="admin-date-range">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setPreset('custom')
                setSelectedYear('')
                setSelectedMonth('')
                setDateFrom(e.target.value)
              }}
              title="Từ ngày"
            />
            <span>–</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setPreset('custom')
                setSelectedYear('')
                setSelectedMonth('')
                setDateTo(e.target.value)
              }}
              title="Đến ngày"
            />
          </div>

          <div className="granularity-switch" role="group" aria-label="Nhóm theo thời gian">
            {[
              { id: 'day', label: 'Ngày' },
              { id: 'month', label: 'Tháng' },
              { id: 'year', label: 'Năm' },
            ].map((g) => (
              <button
                key={g.id}
                type="button"
                className={groupBy === g.id ? 'active' : ''}
                onClick={() => setGroupBy(g.id)}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4 THẺ CHỈ SỐ CHÍNH (ĐÃ SỬA ĐẾM ĐẦY ĐỦ 100%) */}
      <div className="admin-stat-grid">
        <article className="admin-stat-card">
          <div className="stat-card-top">
            <span>Doanh thu đã giao</span>
            <i className="stat-icon mint"><DollarSign size={17} /></i>
          </div>
          <strong>{loading && !dashboard ? '—' : formatCurrency(totalRevenue)}</strong>
          <small>
            Tính trên <b>{formatNumber(deliveredOrders)}</b> đơn đã giao thành công
          </small>
        </article>

        <article className="admin-stat-card is-clickable" onClick={() => onNavigate('orders')}>
          <div className="stat-card-top">
            <span>Tổng đơn hàng</span>
            <i className="stat-icon peach"><ShoppingBag size={17} /></i>
          </div>
          <strong>{loading && !dashboard ? '—' : formatNumber(totalOrders)}</strong>
          <small>
            <b>{formatNumber(deliveredOrders)}</b> đã giao · <b>{formatNumber(pendingOrders)}</b> chờ xác nhận
          </small>
        </article>

        <article className="admin-stat-card is-clickable" onClick={() => onNavigate('products')}>
          <div className="stat-card-top">
            <span>Tổng sản phẩm</span>
            <i className="stat-icon pink"><Package size={17} /></i>
          </div>
          <strong>{loading && !dashboard ? '—' : formatNumber(totalProducts)}</strong>
          <small>
            <b>{formatNumber(activeProducts)}</b> đang bán · <b>{formatNumber(inactiveProducts)}</b> không bán
          </small>
        </article>

        <article className="admin-stat-card is-clickable" onClick={() => onNavigate('users')}>
          <div className="stat-card-top">
            <span>Tổng người dùng</span>
            <i className="stat-icon lavender"><Users size={17} /></i>
          </div>
          <strong>{loading && !dashboard ? '—' : formatNumber(totalUsers)}</strong>
          <small>
            <b>{formatNumber(customerCount)}</b> khách · <b>{formatNumber(adminCount)}</b> admin ·{' '}
            <b>{formatNumber(vipUsers)}</b> VIP
          </small>
        </article>
      </div>

      {/* GHI CHÚ NHANH CÁC VIỆC CẦN XỬ LÝ */}
      {(pendingOrders > 0 || (dashboard?.pending_returns_count ?? 0) > 0 || (dashboard?.pending_blogs_count ?? 0) > 0) && (
        <div className="admin-stat-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <button
            type="button"
            className="admin-stat-card is-clickable"
            style={{ textAlign: 'left', padding: '13px 16px' }}
            onClick={() => onNavigate('orders', { status: 'pending' })}
          >
            <div className="stat-card-top">
              <span>Đơn hàng chờ xác nhận</span>
              <span className="admin-badge warning">{formatNumber(pendingOrders)}</span>
            </div>
          </button>
          <button
            type="button"
            className="admin-stat-card is-clickable"
            style={{ textAlign: 'left', padding: '13px 16px' }}
            onClick={() => onNavigate('returns', { status: 'pending' })}
          >
            <div className="stat-card-top">
              <span>Yêu cầu hoàn trả chờ duyệt</span>
              <span className="admin-badge danger">{formatNumber(dashboard?.pending_returns_count ?? 0)}</span>
            </div>
          </button>
          <button
            type="button"
            className="admin-stat-card is-clickable"
            style={{ textAlign: 'left', padding: '13px 16px' }}
            onClick={() => onNavigate('blog', { status: 'pending' })}
          >
            <div className="stat-card-top">
              <span>Bài viết chờ kiểm duyệt</span>
              <span className="admin-badge info">{formatNumber(dashboard?.pending_blogs_count ?? 0)}</span>
            </div>
          </button>
        </div>
      )}

      {/* BIỂU ĐỒ DOANH THU + PHÂN BỔ TRẠNG THÁI */}
      <div className="admin-dashboard-grid">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2><TrendingUp size={17} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: '#b36677' }} />Biểu đồ doanh thu theo {groupBy === 'year' ? 'năm' : groupBy === 'day' ? 'ngày' : 'tháng'}</h2>
              <p>Cột thể hiện doanh thu đơn đã giao. Nhấp vào cột để xem chi tiết sâu hơn.</p>
            </div>
            {(dateFrom || dateTo) && (
              <button type="button" className="admin-text-button" onClick={() => applyPreset('all')}>
                Xóa bộ lọc ngày
              </button>
            )}
          </div>
          <div className="chart-body">
            {loading && !dashboard ? (
              <div className="admin-empty">Đang tải biểu đồ...</div>
            ) : (
              <RevenueChart
                points={dashboard?.time_series || []}
                groupBy={groupBy}
                selectedPeriod={selectedPeriod}
                onPointClick={handleChartPointClick}
              />
            )}
          </div>
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2><BarChart3 size={17} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: '#b36677' }} />Đơn hàng theo trạng thái</h2>
              <p>Nhấp vào từng trạng thái để mở danh sách tương ứng</p>
            </div>
          </div>
          <div className="chart-body">
            {loading && !dashboard ? (
              <div className="admin-empty">Đang tải...</div>
            ) : ordersByStatus.length ? (
              <div className="status-bar-list">
                {ordersByStatus.map((row) => {
                  const meta = ORDER_STATUS_META[row.status] || { label: row.status, color: '#99898c' }
                  const pct = ((row.count / totalStatusOrders) * 100).toFixed(1)
                  return (
                    <button
                      key={row.status}
                      type="button"
                      className="status-bar-row"
                      onClick={() => onNavigate('orders', { status: row.status })}
                    >
                      <div className="status-bar-meta">
                        <span>{meta.label}</span>
                        <small><b>{formatNumber(row.count)}</b> đơn ({pct}%)</small>
                      </div>
                      <div className="status-bar-track">
                        <div
                          className="status-bar-fill"
                          style={{ width: `${Math.max(2, Number(pct))}%`, background: meta.color }}
                        />
                      </div>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="admin-empty">Chưa có đơn hàng nào.</div>
            )}
          </div>
        </section>
      </div>

      {/* KHỐI CHÍNH: SẢN PHẨM BÁN CHẠY (KHỐI TO, CÓ RANK & ẢNH) + CẢNH BÁO TỒN KHO (KHỐI NHỎ) */}
      <div className="admin-dashboard-grid">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2><Crown size={18} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: '#d9931a' }} />Bảng xếp hạng sản phẩm bán chạy</h2>
              <p>Top 10 sản phẩm có số lượng bán cao nhất từ các đơn đã giao thành công</p>
            </div>
            <button type="button" className="admin-text-button" onClick={() => onNavigate('products')}>
              Xem tất cả sản phẩm <ArrowRight size={13} />
            </button>
          </div>
          {loading && !dashboard ? (
            <div className="admin-empty">Đang tải bảng xếp hạng...</div>
          ) : topProducts.length ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 64 }}>HẠNG</th>
                    <th>SẢN PHẨM</th>
                    <th>DANH MỤC</th>
                    <th style={{ textAlign: 'right' }}>ĐÃ BÁN</th>
                    <th style={{ textAlign: 'right' }}>DOANH THU</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.map((item, idx) => {
                    const rank = item.rank || idx + 1
                    const rankClass = rank <= 3 ? `rank-${rank}` : ''
                    return (
                      <tr key={`${item.product_id || item.product_name}-${rank}`}>
                        <td>
                          <span className={`rank-badge ${rankClass}`}>#{rank}</span>
                        </td>
                        <td>
                          <div className="product-cell">
                            <div className="product-thumb">
                              {item.thumbnail_url ? (
                                <img src={resolveMediaUrl(item.thumbnail_url)} alt={item.product_name} />
                              ) : (
                                (item.product_name || 'S').charAt(0).toUpperCase()
                              )}
                            </div>
                            <div>
                              <b>{item.product_name}</b>
                              {item.product_id && <small>SP-{String(item.product_id).padStart(4, '0')}</small>}
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="admin-badge pink">
                            {item.category_name || 'Chưa phân loại'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <b>{formatNumber(item.quantity)}</b>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <b>{formatCurrency(item.revenue)}</b>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-empty">Chưa có dữ liệu sản phẩm bán chạy trong kỳ này.</div>
          )}
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2><AlertTriangle size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: '#c46c3a' }} />Cảnh báo tồn kho ({formatNumber(dashboard?.low_stock_count ?? 0)})</h2>
              <p>Sản phẩm đang bán có tổng tồn kho ≤ 5, cần nhập thêm hàng</p>
            </div>
            <button type="button" className="admin-text-button" onClick={() => onNavigate('products')}>
              Quản lý <ArrowRight size={13} />
            </button>
          </div>
          {loading && !dashboard ? (
            <div className="admin-empty">Đang tải...</div>
          ) : lowStockProducts.length ? (
            <div className="admin-table-wrap">
              <table className="admin-table admin-table-compact">
                <thead>
                  <tr>
                    <th>SẢN PHẨM</th>
                    <th>TỒN</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStockProducts.map((product) => (
                    <tr key={product.product_id}>
                      <td>
                        <div className="product-cell" style={{ minWidth: 140 }}>
                          <div className="product-thumb sm">
                            {product.thumbnail_url ? (
                              <img src={resolveMediaUrl(product.thumbnail_url)} alt={product.name} />
                            ) : (
                              'S'
                            )}
                          </div>
                          <div>
                            <b style={{ display: 'block', lineHeight: 1.3 }}>{product.name}</b>
                            <small>{product.category_name || 'Chưa phân loại'}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="admin-badge warning stock-low">
                          Còn {product.total_stock}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-empty">Tất cả sản phẩm đang bán đều còn đủ tồn kho.</div>
          )}
        </section>
      </div>

      {/* DOANH THU & SỐ LƯỢNG THEO DANH MỤC THẬT */}
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2><FolderKanban size={17} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: '#b36677' }} />Thống kê theo danh mục sản phẩm</h2>
            <p>Phân bổ số lượng sản phẩm và doanh thu theo tên danh mục thực tế (Áo, Quần, Váy...)</p>
          </div>
          <button type="button" className="admin-text-button" onClick={() => onNavigate('categories')}>
            Quản lý danh mục <ArrowRight size={13} />
          </button>
        </div>
        <div className="chart-body">
          {categoryStats.length ? (
            <div className="status-bar-list">
              {categoryStats.map((cat) => {
                const pct = (Number(cat.revenue || 0) / maxCategoryRevenue) * 100
                return (
                  <button
                    key={cat.category_id}
                    type="button"
                    className="status-bar-row"
                    onClick={() => onNavigate('products', { category_id: String(cat.category_id) })}
                  >
                    <div className="status-bar-meta">
                      <span>{cat.category_name}</span>
                      <small>
                        {formatNumber(cat.product_count)} sp · Đã bán <b>{formatNumber(cat.quantity_sold)}</b> ·{' '}
                        <b>{formatCurrency(cat.revenue)}</b>
                      </small>
                    </div>
                    <div className="status-bar-track">
                      <div
                        className="status-bar-fill"
                        style={{ width: `${Math.max(cat.product_count > 0 ? 2 : 0, pct)}%`, background: '#d48998' }}
                      />
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="admin-empty">Chưa có danh mục nào.</div>
          )}
        </div>
      </section>
    </div>
  )
}
