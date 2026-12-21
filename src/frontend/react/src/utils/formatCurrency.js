// Quy đổi sang định dạng tiền Việt Nam
export const formatPrice = (value) => {
    const amount = Number(value)

    if (!Number.isFinite(amount)) {
        return new Intl.NumberFormat('vi-VN', {
            style: 'currency',
            currency: 'VND',
            maximumFractionDigits: 0,
        }).format(0)
    }

    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(amount)
}