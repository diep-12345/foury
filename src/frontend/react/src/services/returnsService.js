
import { get, post, upload } from './apiClient.js'

export function createReturnRequest(orderId, data) {
  return post(`/orders/${orderId}/returns`, {
    items: data.items, // [{order_item_id, quantity}]
    reason: data.reason,
    description: data.description || null,
    image_urls: data.image_urls || [],
    bank_account: data.bank_name ? {
      bank_name: data.bank_name,
      bank_account_number: data.bank_account_number,
      bank_account_name: data.bank_account_name,
    } : null,
  })
}
export function getMyReturns(params = {}) { return get('/returns/my', params) }
export function getReturnDetail(id) { return get(`/returns/${id}`) }
export function uploadReturnImages(orderId, files) {
  const fd = new FormData(); files.forEach(f => fd.append('files', f))
  return upload(`/orders/${orderId}/returns/images`, fd)
}
