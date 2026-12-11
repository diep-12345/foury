const unavailable = () => Promise.reject(new Error('Backend chưa triển khai API quản lý địa chỉ nhận hàng. Bảng user_addresses trong database chưa có router tương ứng.'))
export function getAddresses() { return unavailable() }
export function createAddress() { return unavailable() }
export function updateAddress() { return unavailable() }
export function deleteAddress() { return unavailable() }
