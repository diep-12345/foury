import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { formatNumber } from '../../utils/adminLogMapper.js'

export default function AdminPagination({
  page,
  limit,
  total,
  onPageChange,
  onLimitChange,
  pageSizeOptions = [20, 50, 100, 200],
  label = 'mục',
}) {
  const totalPages = Math.max(1, Math.ceil((total || 0) / (limit || 1)))
  const safePage = Math.min(Math.max(1, page || 1), totalPages)
  const start = total === 0 ? 0 : (safePage - 1) * limit + 1
  const end = Math.min(total, safePage * limit)

  const pages = []
  const maxButtons = 5
  let first = Math.max(1, safePage - Math.floor(maxButtons / 2))
  let last = Math.min(totalPages, first + maxButtons - 1)
  if (last - first + 1 < maxButtons) {
    first = Math.max(1, last - maxButtons + 1)
  }
  for (let i = first; i <= last; i += 1) pages.push(i)

  return (
    <div className="admin-pagination">
      <div className="admin-pagination-left">
        <span>
          Hiển thị <b>{formatNumber(start)}–{formatNumber(end)}</b> trong tổng <b>{formatNumber(total)}</b> {label}
        </span>
        {onLimitChange && (
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span>Mỗi trang</span>
            <select
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="admin-pagination-buttons">
        <button
          type="button"
          className="admin-page-btn"
          disabled={safePage <= 1}
          onClick={() => onPageChange(1)}
          title="Trang đầu"
          aria-label="Trang đầu"
        >
          <ChevronsLeft size={14} />
        </button>
        <button
          type="button"
          className="admin-page-btn"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          title="Trang trước"
          aria-label="Trang trước"
        >
          <ChevronLeft size={14} />
        </button>
        {pages.map((num) => (
          <button
            key={num}
            type="button"
            className={`admin-page-btn ${num === safePage ? 'active' : ''}`}
            onClick={() => onPageChange(num)}
          >
            {num}
          </button>
        ))}
        <button
          type="button"
          className="admin-page-btn"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          title="Trang sau"
          aria-label="Trang sau"
        >
          <ChevronRight size={14} />
        </button>
        <button
          type="button"
          className="admin-page-btn"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(totalPages)}
          title="Trang cuối"
          aria-label="Trang cuối"
        >
          <ChevronsRight size={14} />
        </button>
      </div>
    </div>
  )
}
