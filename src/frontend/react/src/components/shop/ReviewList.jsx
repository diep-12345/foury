import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { resolveMediaUrl } from '../../services/apiClient.js'
import {
  getProductReviews,
  getEligibleOrderItems,
  createProductReview,
  updateReview,
  uploadReviewImages,
  deleteReview,
} from '../../services/reviewService.js'

function formatDate(value) {
  if (!value) return ''

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return ''

  return date.toLocaleDateString('vi-VN')
}

function getReviewId(review) {
  return review.review_id ?? review.id
}

function getReviewName(review) {
  return (
    review.user?.full_name ||
    review.full_name ||
    review.user_name ||
    'Khách hàng'
  )
}

function getReviewImages(review) {
  if (Array.isArray(review.images)) {
    return review.images.map((image) =>
      typeof image === 'string'
        ? image
        : image.image_url || image.url
    ).filter(Boolean).map(resolveMediaUrl)
  }

  if (Array.isArray(review.image_urls)) {
    return review.image_urls
  }

  return []
}

function getItems(response) {
  if (Array.isArray(response)) return response
  return response?.items || response?.data?.items || []
}

function StarRating({ value, onChange, readOnly = false }) {
  return (
    <div className="review-stars" aria-label={`${value} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={readOnly}
          className={star <= Number(value) ? 'active' : ''}
          onClick={() => onChange?.(star)}
          aria-label={`${star} sao`}
        >
          ★
        </button>
      ))}
    </div>
  )
}

export default function ReviewList({ productId }) {
  const { user, isAuthenticated } = useAuth()

  const [reviews, setReviews] = useState([])
  const [total, setTotal] = useState(0)
  const [averageRating, setAverageRating] = useState(0)
  const [page, setPage] = useState(1)
  const [ratingFilter, setRatingFilter] = useState('')
  const [imageFilter, setImageFilter] = useState(false)
  const [sort, setSort] = useState('newest')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [orderItemId, setOrderItemId] = useState('')
  const [eligibleItems, setEligibleItems] = useState([])
  const [rating, setRating] = useState(5)
  const [content, setContent] = useState('')
  const [files, setFiles] = useState([])

  const [editingId, setEditingId] = useState(null)
  const [editRating, setEditRating] = useState(5)
  const [editContent, setEditContent] = useState('')

  const pageSize = 10

  const loadReviews = useCallback(async () => {
    if (!productId) return

    setLoading(true)
    setError('')

    try {
      const response = await getProductReviews(productId, {
        rating: ratingFilter || undefined,
        has_images: imageFilter ? true : undefined,
        page,
        limit: pageSize,
        sort,
      })

      setReviews(getItems(response))
      setTotal(
        Number(
          response?.total ??
          response?.data?.total ??
          getItems(response).length
        )
      )
      setAverageRating(
        Number(
          response?.average_rating ??
          response?.data?.average_rating ??
          0
        )
      )
    } catch (err) {
      setError(err.message || 'Không thể tải đánh giá sản phẩm.')
    } finally {
      setLoading(false)
    }
  }, [productId, ratingFilter, imageFilter, page, sort])

  useEffect(() => {
    loadReviews()
  }, [loadReviews])

  // Lấy các lần mua đã giao thành công, chưa đánh giá, để người dùng chọn thay vì tự gõ ID
  const loadEligibleItems = useCallback(async () => {
    if (!isAuthenticated || !productId) {
      setEligibleItems([])
      return
    }

    try {
      const items = await getEligibleOrderItems(productId)
      setEligibleItems(Array.isArray(items) ? items : [])
      setOrderItemId((current) => current || String(items?.[0]?.order_item_id ?? ''))
    } catch {
      setEligibleItems([])
    }
  }, [isAuthenticated, productId])

  useEffect(() => {
    loadEligibleItems()
  }, [loadEligibleItems])

  async function handleSubmit(event) {
    event.preventDefault()
    setNotice('')
    setError('')

    if (!isAuthenticated) {
      setError('Vui lòng đăng nhập để gửi đánh giá.')
      return
    }

    if (!orderItemId.trim()) {
      setError('Bạn cần mua và nhận hàng thành công trước khi đánh giá sản phẩm này.')
      return
    }

    if (!content.trim()) {
      setError('Vui lòng nhập nội dung đánh giá.')
      return
    }

    setSubmitting(true)

    try {
      const created = await createProductReview(productId, {
        order_item_id: orderItemId,
        rating,
        content: content.trim(),
      })

      const review = created?.review || created?.data?.review || created
      const reviewId = getReviewId(review)

      if (files.length > 0 && reviewId) {
        await uploadReviewImages(reviewId, files)
      }

      setOrderItemId('')
      setRating(5)
      setContent('')
      setFiles([])
      setNotice('Đánh giá của bạn đã được gửi.')
      setPage(1)
      await Promise.all([loadReviews(), loadEligibleItems()])
    } catch (err) {
      setError(err.message || 'Không thể gửi đánh giá.')
    } finally {
      setSubmitting(false)
    }
  }

  function startEditing(review) {
    setEditingId(getReviewId(review))
    setEditRating(Number(review.rating || 5))
    setEditContent(review.content || review.comment || '')
    setNotice('')
    setError('')
  }

  async function handleUpdate(reviewId) {
    if (!editContent.trim()) {
      setError('Nội dung đánh giá không được để trống.')
      return
    }

    setSubmitting(true)
    setError('')
    setNotice('')

    try {
      await updateReview(reviewId, {
        rating: editRating,
        content: editContent.trim(),
      })

      setEditingId(null)
      setNotice('Đã cập nhật đánh giá.')
      await loadReviews()
    } catch (err) {
      setError(err.message || 'Không thể cập nhật đánh giá.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(reviewId) {
    const confirmed = window.confirm('Bạn có chắc muốn xóa đánh giá này?')

    if (!confirmed) return

    setError('')
    setNotice('')

    try {
      await deleteReview(reviewId)
      setNotice('Đã xóa đánh giá.')
      await loadReviews()
    } catch (err) {
      setError(err.message || 'Không thể xóa đánh giá.')
    }
  }

  function isOwner(review) {
    const reviewUserId = review.user_id ?? review.user?.user_id

    return (
      user &&
      reviewUserId != null &&
      String(reviewUserId) === String(user.user_id)
    )
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <section className="review-section">
      <div className="review-heading">
        <div>
          <p className="section-eyebrow">CUSTOMER REVIEWS</p>
          <h2>Đánh giá sản phẩm</h2>
        </div>

        <div className="review-summary">
          <strong>{averageRating.toFixed(1)}</strong>
          <div>
            <StarRating value={Math.round(averageRating)} readOnly />
            <span>{total} đánh giá</span>
          </div>
        </div>
      </div>

      {error && <p className="form-error">{error}</p>}
      {notice && <p className="form-success">{notice}</p>}

      <div className="review-toolbar">
        <label>
          Lọc theo số sao
          <select
            value={ratingFilter}
            onChange={(event) => {
              setRatingFilter(event.target.value)
              setPage(1)
            }}
          >
            <option value="">Tất cả</option>
            <option value="5">5 sao</option>
            <option value="4">4 sao</option>
            <option value="3">3 sao</option>
            <option value="2">2 sao</option>
            <option value="1">1 sao</option>
          </select>
        </label>

        <label className="review-image-filter">
          <input
            type="checkbox"
            checked={imageFilter}
            onChange={(event) => {
              setImageFilter(event.target.checked)
              setPage(1)
            }}
          />
          Chỉ xem đánh giá có ảnh
        </label>

        <label>
          Sắp xếp
          <select
            value={sort}
            onChange={(event) => {
              setSort(event.target.value)
              setPage(1)
            }}
          >
            <option value="newest">Mới nhất</option>
            <option value="oldest">Cũ nhất</option>
            <option value="highest">Đánh giá cao nhất</option>
            <option value="lowest">Đánh giá thấp nhất</option>
          </select>
        </label>
      </div>

      {loading ? (
        <p className="loading-text">Đang tải đánh giá...</p>
      ) : reviews.length === 0 ? (
        <div className="review-empty">
          <span>☆</span>
          <h3>Chưa có đánh giá</h3>
          <p>Hãy là người đầu tiên chia sẻ cảm nhận về sản phẩm này.</p>
        </div>
      ) : (
        <div className="review-list">
          {reviews.map((review) => {
            const reviewId = getReviewId(review)
            const images = getReviewImages(review)
            const owner = isOwner(review)

            return (
              <article className="review-card" key={reviewId}>
                <div className="review-card-heading">
                  <div className="review-avatar">
                    {(getReviewName(review).charAt(0) || 'K').toUpperCase()}
                  </div>

                  <div className="review-author">
                    <strong>{getReviewName(review)}</strong>
                    <span>{formatDate(review.created_at)}</span>
                  </div>

                  <StarRating value={review.rating || 0} readOnly />
                </div>

                {editingId === reviewId ? (
                  <div className="review-edit-form">
                    <StarRating
                      value={editRating}
                      onChange={setEditRating}
                    />

                    <textarea
                      value={editContent}
                      onChange={(event) => setEditContent(event.target.value)}
                      rows={4}
                      maxLength={2000}
                    />

                    <div className="review-actions">
                      <button
                        type="button"
                        className="primary-button"
                        disabled={submitting}
                        onClick={() => handleUpdate(reviewId)}
                      >
                        Lưu thay đổi
                      </button>

                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setEditingId(null)}
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="review-content">
                    {review.content || review.comment || ''}
                  </p>
                )}

                {images.length > 0 && (
                  <div className="review-images">
                    {images.map((image, index) => (
                      <a
                        href={image}
                        target="_blank"
                        rel="noreferrer"
                        key={`${reviewId}-${index}`}
                      >
                        <img src={image} alt={`Ảnh đánh giá ${index + 1}`} />
                      </a>
                    ))}
                  </div>
                )}

                {owner && editingId !== reviewId && (
                  <div className="review-actions">
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => startEditing(review)}
                    >
                      Chỉnh sửa
                    </button>

                    <button
                      type="button"
                      className="text-button review-delete"
                      onClick={() => handleDelete(reviewId)}
                    >
                      Xóa đánh giá
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="review-pagination">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            Trước
          </button>

          <span>
            Trang {page} / {totalPages}
          </span>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
          >
            Sau
          </button>
        </div>
      )}

      <div className="review-form-wrapper">
        <h3>Viết đánh giá của bạn</h3>

        {!isAuthenticated ? (
          <p className="review-login-note">
            Vui lòng đăng nhập để gửi đánh giá sản phẩm.
          </p>
        ) : (
          <form className="review-form" onSubmit={handleSubmit}>
            {eligibleItems.length === 0 ? (
              <p className="review-login-note">
                Bạn chỉ có thể đánh giá sản phẩm đã mua và đã nhận hàng.
                Hiện chưa có đơn hàng nào đủ điều kiện (hoặc bạn đã đánh giá hết).
              </p>
            ) : (
              <label>
                Đơn hàng cần đánh giá
                <select
                  value={orderItemId}
                  onChange={(event) => setOrderItemId(event.target.value)}
                  required
                >
                  {eligibleItems.map((item) => (
                    <option key={item.order_item_id} value={item.order_item_id}>
                      Đơn #{item.order_id} — {item.product_name} ({item.variant_info})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="review-form-rating">
              <span>Mức độ hài lòng</span>
              <StarRating value={rating} onChange={setRating} />
            </div>

            <label>
              Nội dung đánh giá
              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                rows={5}
                maxLength={2000}
                placeholder="Chia sẻ cảm nhận của bạn về sản phẩm..."
                required
              />
            </label>

            <label>
              Hình ảnh đánh giá
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(event) =>
                  setFiles(Array.from(event.target.files || []))
                }
              />
              <small>
                Ảnh sẽ được tải lên sau khi tạo đánh giá thành công.
              </small>
            </label>

            <button
              type="submit"
              className="primary-button"
              disabled={submitting || eligibleItems.length === 0}
            >
              {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
          </form>
        )}
      </div>
    </section>
  )
}