import { useEffect, useState } from 'react'
import { deleteAdminReview, fetchAdminProducts, fetchProductReviewsAdmin } from '../../services/admin/adminService.js'

export default function AdminReviews() {
  const [products, setProducts] = useState([])
  const [selectedProductId, setSelectedProductId] = useState('')
  const [reviews, setReviews] = useState([])
  const [averageRating, setAverageRating] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    fetchAdminProducts({ limit: 100 })
      .then((res) => {
        const items = res?.items || []
        setProducts(items)
        if (items.length > 0) setSelectedProductId(String(items[0].product_id))
      })
      .catch((err) => setError(err.message))
  }, [])

  async function loadReviews(productId) {
    if (!productId) return
    setLoading(true); setError('')
    try {
      const res = await fetchProductReviewsAdmin(productId)
      setReviews(res?.items || [])
      setAverageRating(res?.average_rating ?? 0)
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  useEffect(() => { if (selectedProductId) loadReviews(selectedProductId) }, [selectedProductId])

  async function handleHideReview(review) {
    if (!window.confirm(`Bạn muốn ẩn đánh giá #${review.review_id} của "${review.user_name}"?`)) return
    setError(''); setNotice('')
    try {
      await deleteAdminReview(review.review_id)
      setNotice(`Đã ẩn đánh giá #${review.review_id}.`)
      await loadReviews(selectedProductId)
    } catch (err) { setError(err.message) }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div><p className="admin-eyebrow">QUẢN LÝ NỘI DUNG</p><h1>Đánh giá sản phẩm</h1><p className="admin-subtitle">Xem và kiểm duyệt đánh giá khách hàng theo từng sản phẩm.</p></div>
        <button className="admin-outline-button" onClick={() => loadReviews(selectedProductId)}>↻ Làm mới</button>
      </div>
      {notice && <div className="admin-alert success">{notice}<button onClick={() => setNotice('')}>×</button></div>}
      {error && <div className="admin-alert error">{error}<button onClick={() => setError('')}>×</button></div>}
      <section className="admin-panel">
        <div className="admin-toolbar">
          <select value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)} style={{ minWidth: '280px' }}>
            <option value="">-- Chọn sản phẩm để xem đánh giá --</option>
            {products.map((p) => <option key={p.product_id} value={p.product_id}>#{p.product_id} - {p.name}</option>)}
          </select>
          <span className="admin-result-count">Điểm trung bình: <b>{Number(averageRating).toFixed(1)} ★</b> ({reviews.length} đánh giá)</span>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>MÃ</th><th>KHÁCH HÀNG</th><th>SỐ SAO</th><th>NỘI DUNG</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan="6" className="table-message">Đang tải đánh giá...</td></tr> : reviews.length === 0 ? <tr><td colSpan="6" className="table-message">Sản phẩm này chưa có đánh giá nào.</td></tr> : reviews.map((rev) => (
                <tr key={rev.review_id}>
                  <td>#{rev.review_id}</td>
                  <td><b>{rev.user_name}</b><small style={{ display: 'block' }}>User #{rev.user_id}</small></td>
                  <td>{'★'.repeat(rev.rating)}</td>
                  <td>{rev.content || <i>Không có nhận xét</i>}</td>
                  <td><span className="admin-badge success">{rev.status}</span></td>
                  <td><button className="danger-link" onClick={() => handleHideReview(rev)}>Ẩn đánh giá</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}