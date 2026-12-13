import { get, post, put, remove } from './apiClient.js'
const BASE = '/api/users/me/addresses'
export function getAddresses() { return get(BASE) }
export function createAddress(data) { return post(BASE, data) }
export function getAddress(id) { return get(`${BASE}/${id}`) }
export function updateAddress(id, data) { return put(`${BASE}/${id}`, data) }
export function deleteAddress(id) { return remove(`${BASE}/${id}`) }
export function setDefaultAddress(id) { return patch(`${BASE}/${id}/default`) }