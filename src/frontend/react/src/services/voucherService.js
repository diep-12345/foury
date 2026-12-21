import { get } from './apiClient.js'

export function getMyVouchers() {
    return get('/api/users/me/vouchers')
}
