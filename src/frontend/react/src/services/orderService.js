
import { get, post } from './apiClient.js'
export function getMyOrders(params = {}) { return get('/orders/my', params) }
export function getOrderDetail(id) { return get(`/orders/${id}`) }
export function getOrderStatusHistory(id) { return get(`/orders/${id}/status-history`) }
export function cancelOrder(id, reason) { return post(`/orders/${id}/cancel`, { reason }) }
export function createOrder({ address_id, delivery_phone, items, note }) {
  return post('/orders', { address_id, delivery_phone, items, payment_method: 'COD', note })
}