
import { get, put, post } from './apiClient.js'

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

export function uploadAvatar(file) {
    if (!(file instanceof File)) {
        throw new Error('Vui lòng chọn ảnh hợp lệ')
    }

    const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
    ]

    if (!allowedTypes.includes(file.type)) {
        throw new Error('Chỉ hỗ trợ ảnh JPG, PNG, WEBP hoặc GIF')
    }

    if (file.size > 5 * 1024 * 1024) {
        throw new Error('Ảnh không được vượt quá 5MB')
    }

    const formData = new FormData()
    formData.append('file', file)

    return post('/api/upload/image?folder=avatars', formData)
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
