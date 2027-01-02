import { get, post, put, patch, remove } from './apiClient.js'

const BASE_URL = '/api/users/me/addresses'

export function getAddresses() {
    return get(BASE_URL)
}

export function createAddress(data) {
    return post(BASE_URL, data)
}

export function getAddress(addressId) {
    return get(`${BASE_URL}/${addressId}`)
}

export function updateAddress(addressId, data) {
    return put(`${BASE_URL}/${addressId}`, data)
}

export function deleteAddress(addressId) {
    return remove(`${BASE_URL}/${addressId}`)
}

export function setDefaultAddress(addressId) {
    return patch(`${BASE_URL}/${addressId}/default`)
}