import { useEffect, useState } from 'react'
import {
  fetchAdminProducts,
  fetchAdminReviews,
  deleteAdminReview,
} from '../../services/admin/adminService.js'
import AdminPagination from '../../components/admin/AdminPagination.jsx'

function formatReviewDate(rev) {
  const raw =
    rev?.created_at ??
    rev?.createdAt ??
    rev?.reviewed_at ??
    rev?.published_at ??
    rev?.updated_at

  if (!raw) return '—'
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('vi-VN')
}

export default function AdminReviews() {
  const [products, setProducts] = useState([])
  const [selectedProductId, setSelectedProductId] = useState('')
  const [reviews, setReviews] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)

  const [ratingFilter, setRatingFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    fetchAdminProducts({ limit: 200 })
      .then((res) => setProducts(Array.isArray(res?.items) ? res.items : []))
      .catch(() => setProducts([]))
  }, [])

  async function loadReviews() {
    setLoading(true)
    setError('')
    try {
      const data = await fetchAdminReviews({
        page,
        limit,
        sort: 'newest',
        product_id: selectedProductId || undefined,
        rating: ratingFilter || undefined,
        keyword: keyword.trim() || undefined,
        from: dateFilter || undefined,
        to: dateFilter || undefined,
      })
      const list = Array.isArray(data?.items) ? data.items : []
      setReviews(list)
      setTotal(Number(data?.total ?? list.length))
    } catch (err) {
      setError(err.message || 'Không tải được danh sách đánh giá.')
      setReviews([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadReviews()
  }, [page, limit, selectedProductId, ratingFilter, dateFilter, keyword])

  async function handleDeleteReview(rev) {
    if (!window.confirm(`Bạn chắc chắn muốn XÓA VĨNH VIỄN đánh giá #${rev.review_id}?`)) return
    setError('')
    setNotice('')
    try {
      await deleteAdminReview(rev.review_id)
      setNotice(`Đã xóa đánh giá #${rev.review_id}.`)
      await loadReviews()
    } catch (err) {
      setError(err.message || 'Không xóa được đánh giá.')
    }
  }

  return (
    <section className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">NỘI DUNG</p>
          <h1>Đánh giá <span>sản phẩm</span></h1>
          <p className="admin-subtitle">Kiểm duyệt bình luận toàn hệ thống (mới nhất lên đầu), lọc theo số sao và thời gian đăng.</p>
        </div>
        <button className="admin-outline-button" onClick={loadReviews} disabled={loading}>
          {loading ? 'Đang tải...' : '↻ Làm mới'}
        </button>
      </div>

      {error && (
        <div className="admin-alert error">
          <span>{error}</span>
          <button onClick={() => setError('')}>×</button>
        </div>
      )}
      {notice && (
        <div className="admin-alert success">
          <span>{notice}</span>
          <button onClick={() => setNotice('')}>×</button>
        </div>
      )}

      <article className="admin-panel">
        <form
          className="admin-toolbar"
          style={{ flexWrap: 'wrap' }}
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            setKeyword(keywordInput.trim())
          }}
        >
          <label className="admin-search">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Tìm nội dung, khách hàng, sản phẩm..."
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
            />
          </label>
          <button type="submit" className="admin-primary-button" disabled={loading}>Tìm</button>

          <select
            style={{ minWidth: 210 }}
            value={selectedProductId}
            onChange={(e) => {
              setPage(1)
              setSelectedProductId(e.target.value)
            }}
          >
            <option value="">Tất cả sản phẩm</option>
            {products.map((p) => (
              <option key={p.product_id} value={p.product_id}>
                #{p.product_id} — {p.product_name}
              </option>
            ))}
          </select>

          <select
            value={ratingFilter}
            onChange={(e) => {
              setPage(1)
              setRatingFilter(e.target.value)
            }}
          >
            <option value="">Tất cả số sao</option>
            <option value="5">5 sao (★★★★★)</option>
            <option value="4">4 sao (★★★★)</option>
            <option value="3">3 sao (★★★)</option>
            <option value="2">2 sao (★★)</option>
            <option value="1">1 sao (★)</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setPage(1)
              setDateFilter(e.target.value)
            }}
            style={{ height: 37, border: '1px solid #eee7e8', borderRadius: 8, padding: '0 11px', fontSize: 11 }}
          />

          {(selectedProductId || ratingFilter || dateFilter || keyword) && (
            <button
              type="button"
              className="admin-outline-button"
              onClick={() => {
                setSelectedProductId('')
                setRatingFilter('')
                setDateFilter('')
                setKeywordInput('')
                setKeyword('')
                setPage(1)
              }}
            >
              Xóa lọc
            </button>
          )}

          <span className="admin-result-count">
            Tổng: {total.toLocaleString('vi-VN')} đánh giá
          </span>
        </form>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>KHÁCH HÀNG</th>
                <th>SẢN PHẨM</th>
                <th>ĐÁNH GIÁ</th>
                <th>NỘI DUNG BÌNH LUẬN</th>
                <th>NGÀY ĐĂNG</th>
                <th>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan="6" className="table-message">Đang tải đánh giá...</td></tr>
              )}
              {!loading && reviews.length === 0 && (
                <tr><td colSpan="6" className="table-message">Không có đánh giá phù hợp.</td></tr>
              )}
              {!loading && reviews.map((rev) => {
                const stars = Math.max(0, Math.min(5, Number(rev.rating || 0)))
                return (
                  <tr key={rev.review_id}>
                    <td>
                      <b>{rev.user_name || rev.full_name || `Người dùng #${rev.user_id}`}</b>
                      <small>ID #{rev.review_id}</small>
                    </td>
                    <td>
                      <b>{rev.product_name || `SP #${rev.product_id}`}</b>
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 14, letterSpacing: '1.5px' }}>
                      <span style={{ color: '#f59e0b' }}>{'★'.repeat(stars)}</span>
                      <span style={{ color: '#e2dadb' }}>{'★'.repeat(5 - stars)}</span>
                    </td>
                    <td style={{ maxWidth: 340 }}>{rev.comment || '—'}</td>
                    <td>{formatReviewDate(rev)}</td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="danger-link"
                          onClick={() => handleDeleteReview(rev)}
                        >
                          Xóa đánh giá
                        </button>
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
          pageSizeOptions={[10, 20, 50, 100]}
          onPageChange={(nextPage) => setPage(nextPage)}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit)
            setPage(1)
          }}
        />
      </article>
    </section>
  )
}
