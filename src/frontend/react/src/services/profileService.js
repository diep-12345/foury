import { get, put } from './apiClient.js'

const BASE_URL = '/api/users'

export function getMyProfile() {
    return get(`${BASE_URL}/me`)
}

export function updateMyProfile(data) {
    return put(`${BASE_URL}/me`, {
        full_name: data.full_name,
        phone: data.phone,
        avatar_url: data.avatar_url || null,
    })
}

export function changePassword(data) {
    return put(`${BASE_URL}/change-password`, {
        old_password: data.old_password || data.current_password,
        new_password: data.new_password,
    })
}

export function getMyMembership() {
    return get(`${BASE_URL}/me/membership`)
}

export function getMembershipTiers() {
    return get(`${BASE_URL}/membership/tiers`)
}