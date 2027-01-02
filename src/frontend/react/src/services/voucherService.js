
import { get } from './apiClient.js'

const BASE_URL = '/api/users'

export function getMyVouchers() {
    return get(`${BASE_URL}/me/vouchers`)
}

export async function getAvailableMyVouchers() {
    const vouchers = await getMyVouchers()

    return (Array.isArray(vouchers) ? vouchers : []).filter(
        item => item.status === 'available'
    )
}

export async function getUsedMyVouchers() {
    const vouchers = await getMyVouchers()

    return (Array.isArray(vouchers) ? vouchers : []).filter(
        item => item.status === 'used'
    )
}

export async function getExpiredMyVouchers() {
    const vouchers = await getMyVouchers()

    return (Array.isArray(vouchers) ? vouchers : []).filter(
        item => {
            if (item.status === 'expired') return true

            if (!item.voucher?.end_at) return false

            return new Date(item.voucher.end_at).getTime() < Date.now()
        }
    )
}

export async function getMyVoucherById(userVoucherId) {
    const vouchers = await getMyVouchers()

    return (
        (Array.isArray(vouchers) ? vouchers : []).find(
            item => Number(item.user_voucher_id) === Number(userVoucherId)
        ) || null
    )
}

export function formatVoucherDiscount(voucher) {
    if (!voucher) return ''

    const value = Number(voucher.discount_value || 0)

    if (voucher.discount_type === 'percent') {
        return `Giảm ${value}%`
    }

    return `Giảm ${new Intl.NumberFormat('vi-VN').format(value)}đ`
}

export function formatVoucherMoney(value) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(Number(value) || 0)
}

export function isVoucherExpired(voucher) {
    if (!voucher?.end_at) return false

    return new Date(voucher.end_at).getTime() < Date.now()
}

export function isVoucherUpcoming(voucher) {
    if (!voucher?.start_at) return false

    return new Date(voucher.start_at).getTime() > Date.now()
}

export function isVoucherUsable(userVoucher) {
    if (!userVoucher || userVoucher.status !== 'available') {
        return false
    }

    const voucher = userVoucher.voucher

    if (!voucher) return false

    if (isVoucherExpired(voucher) || isVoucherUpcoming(voucher)) {
        return false
    }

    return true
}

export function sortMyVouchers(vouchers = []) {
    return [...vouchers].sort((a, b) => {
        const aUsable = isVoucherUsable(a)
        const bUsable = isVoucherUsable(b)

        if (aUsable !== bUsable) {
            return Number(bUsable) - Number(aUsable)
        }

        return (
            new Date(a.voucher?.end_at || 0).getTime() -
            new Date(b.voucher?.end_at || 0).getTime()
        )
    })
}
