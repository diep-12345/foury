
import { get, put } from './apiClient.js'

export function getMyProfile() {
    return get('/api/users/me')
}

export function updateMyProfile(data) {
    return put('/api/users/me', {
        full_name: data.full_name,
        phone: data.phone,
        avatar_url: data.avatar_url || null,
    })
}

export function changePassword(data) {
    return put('/api/users/change-password', {
        old_password: data.old_password,
        new_password: data.new_password,
    })
}
