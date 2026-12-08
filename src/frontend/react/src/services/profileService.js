import { get, put } from './apiClient.js'

//Lấy thông tin hồ sơ của người dùng đang đăng nhập.
export function getMyProfile() {
    return get(`/api/users/me`)
}
//Cập nhật thông tin cá nhân của người dùng.
// Backend chỉ định nghĩa PUT /api/users/me (không có PATCH) nên phải dùng put.
export function updateMyProfile(data) {
    return put(`/api/users/me`, data)
}
//Thay đổi mật khẩu tài khoản.
export function changePassword(data) {
    return put(`/api/users/change-password`, data)
}