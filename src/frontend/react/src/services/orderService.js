
import { get, post } from './apiClient.js'

export function createOrder(data) {
    return post('/api/orders', {
        shipping_name: data.shipping_name,
        shipping_phone: data.shipping_phone,
        shipping_address: data.shipping_address,
        payment_method: 'COD',
        note: data.note || null,
    })
}

export function getMyOrders(params = {}) {
    return get('/api/orders', params)
}

export function getOrderDetail(orderId) {
    return get(`/api/orders/${orderId}`)
}

export function getOrderStatusHistory(orderId) {
    return get(`/api/orders/${orderId}/status-history`)
}

export function cancelOrder(orderId, reason) {
    return post(`/api/orders/${orderId}/cancel`, { reason })
}
