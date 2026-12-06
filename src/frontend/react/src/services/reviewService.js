
import { get, post, patch, remove, upload } from './apiClient.js'

export function getProductReviews(productId, params = {}) {
  const query = {
    rating: params.rating || undefined,
    has_images: params.has_images ?? undefined,
    page: params.page || 1,
    limit: params.limit || 10,
    sort: params.sort || 'newest',
  }

  return get(`/products/${productId}/reviews`, query)
}

export function createProductReview(productId, data) {
  return post(`/products/${productId}/reviews`, {
    order_item_id: Number(data.order_item_id),
    rating: Number(data.rating),
    content: data.content,
    image_urls: data.image_urls || [],
  })
}

export function updateReview(reviewId, data) {
  return patch(`/reviews/${reviewId}`, {
    rating: Number(data.rating),
    content: data.content,
  })
}

export function uploadReviewImages(reviewId, files) {
  const formData = new FormData()

  Array.from(files).forEach((file) => {
    formData.append('files', file)
  })

  return upload(`/reviews/${reviewId}/images`, formData)
}

export function deleteReview(reviewId) {
  return remove(`/reviews/${reviewId}`)
}

export function getEligibleOrderItems(productId) {
  return get(`/products/${productId}/reviews/eligible`)
}