import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatNumber } from '../../utils/adminLogMapper.js'

export default function AdminPagination({
  page,
  limit,
  total,
  onPageChange,
  onLimitChange,
  pageSizeOptions = [10, 20, 50, 100],
}) {
  const totalPages = Math.max(1, Math.ceil((total || 0) / (limit || 1)))
  const safePage = Math.min(Math.max(1, page || 1), totalPages)
  const [jumpPage, setJumpPage] = useState(String(safePage))

  useEffect(() => {
    setJumpPage(String(safePage))
  }, [safePage])

  const goToPage = (target) => {
    const parsed = Number(target)
    if (!Number.isFinite(parsed)) return
    const clamped = Math.min(totalPages, Math.max(1, Math.floor(parsed)))
    setJumpPage(String(clamped))
    if (clamped !== safePage) onPageChange(clamped)
  }

  const handleJumpSubmit = (e) => {
    e.preventDefault()
    goToPage(jumpPage)
  }

  return (
    <div className="admin-pagination">
      <div className="admin-pagination-left">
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

      <div className="admin-pagination-right">
        <div className="admin-pagination-buttons">
          <button
            type="button"
            className="admin-page-btn"
            disabled={safePage <= 1}
            onClick={() => goToPage(safePage - 1)}
            title="Trang trước"
            aria-label="Trang trước"
          >
            <ChevronLeft size={14} />
          </button>
        </div>

        <form className="admin-pagination-jump" onSubmit={handleJumpSubmit}>
          <span>Đi tới trang</span>
          <input
            type="number"
            min={1}
            max={totalPages}
            value={jumpPage}
            onChange={(e) => setJumpPage(e.target.value)}
            aria-label="Số trang cần đến"
          />
          <span className="admin-pagination-total">/ {formatNumber(totalPages)}</span>
          <button type="submit" className="admin-pagination-go">
            Đi
          </button>
        </form>

        <div className="admin-pagination-buttons">
          <button
            type="button"
            className="admin-page-btn"
            disabled={safePage >= totalPages}
            onClick={() => goToPage(safePage + 1)}
            title="Trang sau"
            aria-label="Trang sau"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
