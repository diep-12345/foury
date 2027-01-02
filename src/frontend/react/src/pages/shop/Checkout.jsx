import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { useCart } from '../../contexts/CartContext.jsx'
import { formatPrice } from '../../utils/formatCurrency.js'
import { createOrder, getCheckoutPreview } from '../../services/orderService.js'
import {
    getAddresses, createAddress,
} from '../../services/addressService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import { getProvinces, getWards } from '../../services/locationService.js'
import { getMyVouchers } from '../../services/voucherService.js'
import '../../styles/Checkout.css'

function normalizeSearch(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .trim()
}

function getProvinceDisplayName(name) {
    return String(name || '')
        .replace(/^(?:tỉnh|thành phố|tp\.?)\s*/i, '')
        .trim()
}

function SearchableSelect({
    options,
    value,
    onChange,
    placeholder,
    searchPlaceholder,
    disabled = false,
    loading = false,
}) {
    const [open, setOpen] = useState(false)
    const [query, setQuery] = useState('')
    const selected = options.find(option => String(option.value) === String(value))
    const normalizedQuery = normalizeSearch(query)
    const queryWords = normalizedQuery.split(/\s+/).filter(Boolean)

    const filteredOptions = options.filter(option => {
        if (!queryWords.length) return true

        const labelWords = normalizeSearch(option.label).split(/\s+/).filter(Boolean)

        return labelWords.some((_, startIndex) =>
            queryWords.every((word, wordIndex) =>
                labelWords[startIndex + wordIndex]?.startsWith(word)
            )
        )
    })

    function choose(option) {
        onChange(option.value)
        setQuery('')
        setOpen(false)
    }

    return (
        <div className="checkout-search-select" style={{ position: 'relative', width: '100%' }}>
            <button
                type="button"
                className="checkout-search-select-trigger"
                disabled={disabled || loading}
                onClick={() => {
                    setOpen(current => !current)
                    setQuery('')
                }}
                style={{
                    width: '100%',
                    minHeight: 46,
                    padding: '0 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    textAlign: 'left',
                    border: '1px solid var(--foury-border, #d8d2ce)',
                    borderRadius: 8,
                    background: 'var(--foury-card, #fff)',
                    color: 'inherit',
                    cursor: disabled || loading ? 'not-allowed' : 'pointer',
                }}
            >
                <span style={{ opacity: selected ? 1 : 0.65 }}>
                    {loading ? 'Đang tải...' : selected?.label || placeholder}
                </span>
                <i className={`fa-solid fa-chevron-${open ? 'up' : 'down'}`} />
            </button>

            {open && (
                <div
                    className="checkout-search-select-menu"
                    style={{
                        position: 'absolute',
                        zIndex: 30,
                        top: 'calc(100% + 5px)',
                        left: 0,
                        right: 0,
                        padding: 8,
                        border: '1px solid var(--foury-border, #d8d2ce)',
                        borderRadius: 8,
                        background: 'var(--foury-card, #fff)',
                        boxShadow: '0 10px 28px rgba(0,0,0,.14)',
                    }}
                >
                    <input
                        type="search"
                        autoFocus
                        value={query}
                        onChange={event => setQuery(event.target.value)}
                        onKeyDown={event => {
                            if (event.key === 'Escape') setOpen(false)
                            if (event.key === 'Enter' && filteredOptions.length === 1) {
                                event.preventDefault()
                                choose(filteredOptions[0])
                            }
                        }}
                        placeholder={searchPlaceholder}
                        autoComplete="off"
                        style={{
                            width: '100%',
                            minHeight: 40,
                            padding: '0 11px',
                            marginBottom: 7,
                            border: '1px solid var(--foury-border, #d8d2ce)',
                            borderRadius: 6,
                            background: 'var(--foury-bg, #fff)',
                            color: 'inherit',
                            outlineOffset: 2,
                        }}
                    />
                    <div style={{ maxHeight: 220, overflowY: 'auto' }}>
                        {filteredOptions.length ? filteredOptions.map(option => (
                            <button
                                type="button"
                                key={option.value}
                                onMouseDown={event => event.preventDefault()}
                                onClick={() => choose(option)}
                                style={{
                                    display: 'block',
                                    width: '100%',
                                    padding: '10px 11px',
                                    border: 0,
                                    borderRadius: 5,
                                    background: String(option.value) === String(value) ? 'var(--foury-soft, #f3eeeb)' : 'transparent',
                                    color: 'inherit',
                                    textAlign: 'left',
                                    cursor: 'pointer',
                                }}
                            >
                                {option.label}
                            </button>
                        )) : (
                            <p style={{ margin: 0, padding: 12, opacity: .65 }}>Không tìm thấy kết quả.</p>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}

const emptyAddress = {
    receiver_name: '',
    receiver_phone: '',
    province: '',
    district: 'Không áp dụng',
    ward: '',
    street_address: '',
    is_default: false,
}

export default function Checkout({ onBack, onOpenAuth, selectedItems, selectedVoucherId: initialSelectedVoucherId }) {
    const { isAuthenticated, user } = useAuth()
    const { items: cartItems, removeItem } = useCart()

    const items = useMemo(
        () => Array.isArray(selectedItems) ? selectedItems : cartItems,
        [selectedItems, cartItems]
    )

    const orderItems = useMemo(
        () => items.map(item => ({
            variant_id: Number(item.variant_id),
            quantity: Number(item.quantity),
        })),
        [items]
    )

    const [provinces, setProvinces] = useState([])
    const [wards, setWards] = useState([])
    const [loadingLocations, setLoadingLocations] = useState(false)
    const [selectedProvinceCode, setSelectedProvinceCode] = useState('')

    const [addresses, setAddresses] = useState([])
    const [selectedAddressId, setSelectedAddressId] = useState('')
    const [showAddressForm, setShowAddressForm] = useState(false)

    const [addressForm, setAddressForm] = useState({
        ...emptyAddress,
        receiver_name: user?.full_name || '',
        receiver_phone: user?.phone || '',
    })

    const [form, setForm] = useState({
        shipping_name: user?.full_name || '',
        shipping_phone: user?.phone || '',
        shipping_address: '',
        payment_method: 'COD',
        note: '',
    })

    const [loadingAddresses, setLoadingAddresses] = useState(false)
    const [savingAddress, setSavingAddress] = useState(false)
    const [error, setError] = useState('')
    const [addressError, setAddressError] = useState('')
    const [busy, setBusy] = useState(false)
    const [order, setOrder] = useState(null)
    const [checkoutPreview, setCheckoutPreview] = useState(null)
    const [loadingCheckoutPreview, setLoadingCheckoutPreview] = useState(false)
    const [checkoutPreviewError, setCheckoutPreviewError] = useState('')
    const [selectedVoucherName, setSelectedVoucherName] = useState('')
    const [voucherOptions, setVoucherOptions] = useState([])
    const [voucherLoading, setVoucherLoading] = useState(false)
    const [voucherError, setVoucherError] = useState('')
    const [activeVoucherId, setActiveVoucherId] = useState(initialSelectedVoucherId || null)

    useEffect(() => {
        let active = true

        async function loadVouchers() {
            if (!isAuthenticated) {
                setVoucherOptions([])
                setActiveVoucherId(null)
                return
            }

            setVoucherLoading(true)
            setVoucherError('')

            try {
                const result = await getMyVouchers()
                const rows = Array.isArray(result)
                    ? result
                    : result?.items || result?.data?.items || result?.data || []
                if (active) setVoucherOptions(Array.isArray(rows) ? rows : [])
            } catch (err) {
                if (active) {
                    setVoucherOptions([])
                    setVoucherError(err.message || 'Không thể tải voucher của bạn.')
                }
            } finally {
                if (active) setVoucherLoading(false)
            }
        }

        loadVouchers()
        return () => { active = false }
    }, [isAuthenticated])

    useEffect(() => {
        setActiveVoucherId(initialSelectedVoucherId || null)
    }, [initialSelectedVoucherId])

    useEffect(() => {
        const selected = voucherOptions.find(
            item => Number(item.user_voucher_id) === Number(activeVoucherId)
        )
        setSelectedVoucherName(
            selected?.voucher?.title || selected?.voucher?.code || ''
        )
    }, [voucherOptions, activeVoucherId])

    async function loadAddresses() {
        if (!isAuthenticated) {
            setAddresses([])
            setSelectedAddressId('')
            return
        }

        setLoadingAddresses(true)
        setAddressError('')

        try {
            const result = await getAddresses()

            const rows = Array.isArray(result)
                ? result
                : result?.items || []

            setAddresses(rows)

            if (rows.length > 0) {
                const preferred =
                    rows.find(item => item.is_default) || rows[0]

                selectAddress(preferred)
            } else {
                setSelectedAddressId('')
            }
        } catch (err) {
            setAddressError(
                err.message || 'Không thể tải địa chỉ nhận hàng.'
            )
        } finally {
            setLoadingAddresses(false)
        }
    }
      useEffect(() => {
        loadAddresses()
    }, [isAuthenticated])

    useEffect(() => {
        let active = true

        async function loadCheckoutPreview() {
            setCheckoutPreview(null)
            setCheckoutPreviewError('')

            const phone = form.shipping_phone.trim()

            if (
                !isAuthenticated ||
                !selectedAddressId ||
                !items.length ||
                !/^(03|05|07|08|09)[0-9]{8}$/.test(phone) ||
                orderItems.some(item => !item.variant_id || item.quantity < 1)
            ) {
                setLoadingCheckoutPreview(false)
                return
            }

            setLoadingCheckoutPreview(true)

            try {
                const result = await getCheckoutPreview({
                    address_id: Number(selectedAddressId),
                    delivery_phone: phone,
                    items: orderItems,
                    user_voucher_id: activeVoucherId || null,
                })

                if (active) {
                    setCheckoutPreview(result?.data || result)
                }
            } catch (err) {
                if (active) {
                    setCheckoutPreviewError(
                        err.message || 'Không thể tính phí vận chuyển. Vui lòng thử lại.'
                    )
                }
            } finally {
                if (active) setLoadingCheckoutPreview(false)
            }
        }

        loadCheckoutPreview()

        return () => {
            active = false
        }
    }, [
        isAuthenticated,
        selectedAddressId,
        form.shipping_phone,
        orderItems,
        items.length,
        activeVoucherId,
    ])

    useEffect(() => {
        async function loadProvinceOptions() {
            setLoadingLocations(true)

            try {
                const data = await getProvinces()
                setProvinces(Array.isArray(data) ? data : [])
            } catch {
                setAddressError('Không thể tải danh sách tỉnh/thành phố.')
            } finally {
                setLoadingLocations(false)
            }
        }

        loadProvinceOptions()
    }, [])

    async function handleProvinceChange(e) {
        const code = e.target.value
        const province = provinces.find(item => String(item.code) === code)

        setSelectedProvinceCode(code)
        setWards([])

        setAddressForm(prev => ({
            ...prev,
            province: province?.name || '',
            district: 'Không áp dụng',
            ward: '',
        }))

        if (!code) return

        setLoadingLocations(true)

        try {
            const data = await getWards(code)
            setWards(Array.isArray(data) ? data : data?.wards || [])
        } catch {
            setAddressError('Không thể tải danh sách phường/xã.')
        } finally {
            setLoadingLocations(false)
        }
    }

    function handleWardChange(e) {
        const ward = wards.find(item => String(item.code) === e.target.value)

        setAddressForm(prev => ({
            ...prev,
            ward: ward?.name || '',
        }))

        setAddressError('')
    }

    function selectAddress(address) {
        setSelectedAddressId(String(address.address_id))

        setForm(prev => ({
            ...prev,
            shipping_name: address.receiver_name || '',
            shipping_phone: address.receiver_phone || '',
            shipping_address: [
                address.street_address,
                address.ward,
                address.district !== 'Không áp dụng' ? address.district : '',
                address.province,
            ].filter(Boolean).join(', '),
        }))

        setShowAddressForm(false)
        setAddressError('')
        setError('')
    }

    function handleAddressFormChange(e) {
        const { name, value, checked, type } = e.target

        setAddressForm(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value,
        }))

        setAddressError('')
    }

    function handleChange(e) {
        const { name, value } = e.target

        setForm(prev => ({
            ...prev,
            [name]: value,
        }))
    }

    function openNewAddressForm() {
        if (!isAuthenticated) {
            onOpenAuth?.()
            return
        }

        setAddressForm({
            ...emptyAddress,
            receiver_name: user?.full_name || '',
            receiver_phone: user?.phone || '',
            is_default: addresses.length === 0,
        })

        setSelectedProvinceCode('')
        setWards([])
        setAddressError('')
        setShowAddressForm(true)
    }

    async function saveNewAddress() {
        if (!isAuthenticated) {
            onOpenAuth?.()
            return
        }

        const requiredFields = [
            ['receiver_name', 'Vui lòng nhập họ tên người nhận.'],
            ['receiver_phone', 'Vui lòng nhập số điện thoại.'],
            ['province', 'Vui lòng nhập tỉnh/thành phố.'],
            ['ward', 'Vui lòng nhập phường/xã.'],
            ['street_address', 'Vui lòng nhập số nhà, tên đường.'],
        ]

        for (const [field, message] of requiredFields) {
            if (!String(addressForm[field] || '').trim()) {
                setAddressError(message)
                return
            }
        }

        const phone = addressForm.receiver_phone.trim()

        if (!/^(03|05|07|08|09)[0-9]{8}$/.test(phone)) {
            setAddressError('Số điện thoại không hợp lệ.')
            return
        }

        setSavingAddress(true)
        setAddressError('')

        try {
            const payload = {
                ...addressForm,
                receiver_name: addressForm.receiver_name.trim(),
                receiver_phone: phone,
                province: addressForm.province.trim(),
                district: 'Không áp dụng',
                ward: addressForm.ward.trim(),
                street_address: addressForm.street_address.trim(),
                is_default: addressForm.is_default || addresses.length === 0,
            }

            await createAddress(payload)

            const result = await getAddresses()

            const rows = Array.isArray(result)
                ? result
                : result?.items || []

            setAddresses(rows)

            const selected =
                rows.find(item =>
                    item.receiver_name === payload.receiver_name &&
                    item.receiver_phone === payload.receiver_phone &&
                    item.street_address === payload.street_address
                ) ||
                rows.find(item => item.is_default) ||
                rows[rows.length - 1]

            if (selected) selectAddress(selected)

            setAddressForm({
                ...emptyAddress,
                receiver_name: user?.full_name || '',
                receiver_phone: user?.phone || '',
            })

            setSelectedProvinceCode('')
            setWards([])
            setShowAddressForm(false)
            setAddressError('')
        } catch (err) {
            setAddressError(
                err.message || 'Không thể lưu địa chỉ. Vui lòng thử lại.'
            )
        } finally {
            setSavingAddress(false)
        }
    }   
    async function submit(e) {
        e.preventDefault()
        setError('')

        if (!isAuthenticated) {
            onOpenAuth?.()
            return
        }

        if (!items.length) {
            setError('Bạn chưa chọn sản phẩm nào để thanh toán.')
            return
        }

        if (orderItems.some(item => !item.variant_id || item.quantity < 1)) {
            setError('Thông tin sản phẩm được chọn không hợp lệ. Vui lòng kiểm tra lại giỏ hàng.')
            return
        }

        if (!selectedAddressId) {
            setError('Vui lòng chọn địa chỉ nhận hàng.')
            return
        }

        if (
            !form.shipping_name.trim() ||
            !form.shipping_phone.trim() ||
            !form.shipping_address.trim()
        ) {
            setError('Thông tin giao hàng chưa đầy đủ.')
            return
        }

        if (!/^(03|05|07|08|09)[0-9]{8}$/.test(form.shipping_phone.trim())) {
            setError('Số điện thoại nhận hàng không hợp lệ.')
            return
        }

        if (!checkoutPreview || loadingCheckoutPreview) {
            setError('Thông tin phí vận chuyển chưa được xác nhận. Vui lòng chờ hệ thống tính lại.')
            return
        }

        setBusy(true)

        try {
            const result = await createOrder({
                address_id: Number(selectedAddressId),
                delivery_phone: form.shipping_phone.trim(),
                items: orderItems,
                payment_method: 'COD',
                note: form.note.trim() || null,
                user_voucher_id: activeVoucherId || null,
            })

            setOrder(result?.order || result)

            await Promise.allSettled(
                items.filter(item => item.id != null).map(item => removeItem(item.id))
            )
        } catch (err) {
            if (err.status === 404) {
                setError('API đặt hàng chưa được đăng ký trong Backend. Vui lòng kiểm tra router /api/orders.')
            } else if (err.status === 401) {
                setError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
            } else {
                setError(err.message || 'Không thể đặt hàng. Vui lòng thử lại.')
            }
        } finally {
            setBusy(false)
        }
    }

    if (order) {
        return (
            <main className="page-container checkout-page">
                <div className="foury-receipt-stage">
                    <div className="foury-receipt-slot" aria-hidden="true" />
                    <section className="order-success foury-receipt-card">
                        <div className="foury-receipt-stamp" aria-hidden="true">
                            ĐÃ XÁC NHẬN
                        </div>

                        <p className="foury-receipt-eyebrow">FOURY ORDER RECEIPT</p>
                        <h1>Đặt hàng thành công</h1>
                        <p className="foury-receipt-subtitle">
                            Cảm ơn bạn đã lựa chọn Foury. Đơn hàng của bạn đang được chuẩn bị cẩn thận.
                        </p>

                        <div className="foury-receipt-divider" />

                        <dl className="foury-receipt-details">
                            <div>
                                <dt>Mã đơn hàng</dt>
                                <dd>#{order.order_id || order.id || 'Đã tạo'}</dd>
                            </div>
                            <div>
                                <dt>Phương thức thanh toán</dt>
                                <dd>COD</dd>
                            </div>
                            {Number(order.discount_amount || 0) > 0 && (
                                <div className="is-discount">
                                    <dt>Voucher đã áp dụng</dt>
                                    <dd>-{formatPrice(order.discount_amount)}</dd>
                                </div>
                            )}
                            <div className="is-total">
                                <dt>Tổng thanh toán</dt>
                                <dd>{formatPrice(order.total ?? order.total_amount ?? 0)}</dd>
                            </div>
                        </dl>

                        <button
                            className="primary-button"
                            type="button"
                            onClick={onBack}
                        >
                            Tiếp tục mua sắm
                        </button>
                    </section>
                </div>
            </main>
        )
    }

    return (
        <main className="page-container checkout-page">
            <button
                type="button"
                className="back-link"
                onClick={onBack}
            >
                ← Quay lại giỏ hàng
            </button>

            <header className="store-title">
                <p className="section-eyebrow">SECURE CHECKOUT</p>
                <h1>Thanh toán</h1>
                <p>
                    Kiểm tra thông tin nhận hàng trước khi đặt đơn.
                </p>
            </header>

            {!isAuthenticated && (
                <p className="form-error">
                    Bạn cần đăng nhập để đặt hàng.{' '}
                    <button
                        type="button"
                        className="text-link"
                        onClick={onOpenAuth}
                    >
                        Đăng nhập
                    </button>
                </p>
            )}

            <div className="checkout-layout">
                <form
                    className="checkout-form"
                    onSubmit={submit}
                >
                    <section className="checkout-section">
                        <div className="checkout-section-heading">
                            <h2>Thông tin giao hàng</h2>
                            <span>
                                <i className="fa-solid fa-location-dot" />
                                Địa chỉ nhận hàng
                            </span>
                        </div>

                        {loadingAddresses ? (
                            <p className="empty-inline">
                                Đang tải địa chỉ nhận hàng...
                            </p>
                        ) : (
                            <>
                                {addresses.length > 0 && (
                                    <div className="checkout-address-list">
                                        {addresses.map(address => (
                                            <label
                                                key={address.address_id}
                                                className={`checkout-address-option ${
                                                    String(selectedAddressId) === String(address.address_id)
                                                        ? 'selected'
                                                        : ''
                                                }`}
                                            >
                                                <input
                                                    type="radio"
                                                    name="checkout_address"
                                                    value={address.address_id}
                                                    checked={
                                                        String(selectedAddressId) === String(address.address_id)
                                                    }
                                                    onChange={() => selectAddress(address)}
                                                />

                                                <span className="checkout-address-content">
                                                    <span className="checkout-address-top">
                                                        <strong>
                                                            {address.receiver_name}
                                                        </strong>

                                                        {address.is_default && (
                                                            <span className="default-address-tag">
                                                                Mặc định
                                                            </span>
                                                        )}
                                                    </span>

                                                    <span className="checkout-address-phone">
                                                        {address.receiver_phone}
                                                    </span>

                                                    <span className="checkout-address-text">
                                                        {[
                                                            address.street_address,
                                                            address.ward,
                                                            address.district !== 'Không áp dụng'
                                                                ? address.district
                                                                : '',
                                                            address.province,
                                                        ].filter(Boolean).join(', ')}
                                                    </span>
                                                </span>

                                                {String(selectedAddressId) === String(address.address_id) && (
                                                    <i className="fa-solid fa-circle-check checkout-address-check" />
                                                )}
                                            </label>
                                        ))}
                                    </div>
                                )}

                                {!showAddressForm && (
                                    <button
                                        type="button"
                                        className="checkout-add-address"
                                        onClick={openNewAddressForm}
                                    >
                                        <i className="fa-solid fa-plus" />
                                        Thêm địa chỉ mới
                                    </button>
                                )}
                            </>
                        )}

                        {showAddressForm && (
                            <div
                                className="checkout-new-address"
                                onKeyDown={e => {
                                    if (
                                        e.key === 'Enter' &&
                                        e.target.tagName !== 'TEXTAREA'
                                    ) {
                                        e.preventDefault()
                                    }
                                }}
                            >
                                <div className="checkout-new-address-heading">
                                    <h3>Địa chỉ giao hàng mới</h3>

                                    <button
                                        type="button"
                                        className="text-link"
                                        onClick={() => {
                                            setShowAddressForm(false)
                                            setAddressError('')
                                        }}
                                    >
                                        Đóng
                                    </button>
                                </div>

                                <div className="checkout-address-fields">
                                    <label>
                                        Họ tên người nhận
                                        <input
                                            name="receiver_name"
                                            required
                                            minLength="2"
                                            value={addressForm.receiver_name}
                                            onChange={handleAddressFormChange}
                                            placeholder="Nhập họ tên"
                                        />
                                    </label>

                                    <label>
                                        Số điện thoại
                                        <input
                                            name="receiver_phone"
                                            type="tel"
                                            required
                                            value={addressForm.receiver_phone}
                                            onChange={handleAddressFormChange}
                                            placeholder="Nhập số điện thoại"
                                        />
                                    </label>

                                    <label>
                                        Tỉnh / Thành phố
                                        <SearchableSelect
                                            options={provinces.map(province => ({
                                                value: String(province.code),
                                                label: getProvinceDisplayName(province.name),
                                            }))}
                                            value={selectedProvinceCode}
                                            onChange={code => handleProvinceChange({
                                                target: { value: code },
                                            })}
                                            placeholder="Chọn tỉnh / thành phố"
                                            searchPlaceholder="Gõ để tìm tỉnh / thành phố..."
                                            loading={loadingLocations && provinces.length === 0}
                                        />
                                    </label>

                                    <label>
                                        Phường / Xã
                                        <SearchableSelect
                                            options={wards.map(ward => ({
                                                value: String(ward.code),
                                                label: ward.name,
                                            }))}
                                            value={wards.find(
                                                item => item.name === addressForm.ward
                                            )?.code || ''}
                                            onChange={code => handleWardChange({
                                                target: { value: code },
                                            })}
                                            placeholder="Chọn phường / xã"
                                            searchPlaceholder="Gõ để tìm phường / xã..."
                                            disabled={!selectedProvinceCode}
                                            loading={loadingLocations && Boolean(selectedProvinceCode)}
                                        />
                                    </label>

                                    <label className="checkout-address-street">
                                        Số nhà, tên đường
                                        <input
                                            name="street_address"
                                            required
                                            value={addressForm.street_address}
                                            onChange={handleAddressFormChange}
                                            placeholder="Số nhà, tên đường"
                                        />
                                    </label>
                                </div>

                                <label className="checkout-default-checkbox">
                                    <input
                                        type="checkbox"
                                        name="is_default"
                                        checked={addressForm.is_default}
                                        onChange={handleAddressFormChange}
                                    />
                                    Đặt làm địa chỉ mặc định
                                </label>

                                {addressError && (
                                    <p className="form-error">
                                        {addressError}
                                    </p>
                                )}

                                <div className="checkout-address-actions">
                                    <button
                                        type="button"
                                        className="secondary-button"
                                        onClick={() => {
                                            setShowAddressForm(false)
                                            setAddressError('')
                                        }}
                                    >
                                        Hủy
                                    </button>

                                    <button
                                        type="button"
                                        className="primary-button"
                                        disabled={savingAddress}
                                        onClick={saveNewAddress}
                                    >
                                        {savingAddress
                                            ? 'Đang lưu...'
                                            : 'Lưu địa chỉ'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {addressError && !showAddressForm && (
                            <p className="form-error">
                                {addressError}
                            </p>
                        )}

                        {selectedAddressId && (
                            <div className="checkout-selected-info">
                                <i className="fa-solid fa-circle-info" />
                                Đơn hàng sẽ được giao đến địa chỉ đã chọn ở trên.
                            </div>
                        )}
                    </section>

                    <section className="checkout-section checkout-voucher-section">
                        <div className="checkout-section-heading">
                            <h2><i className="fa-solid fa-ticket" /> Voucher của bạn</h2>
                            {activeVoucherId && (
                                <button
                                    type="button"
                                    className="text-link"
                                    onClick={() => setActiveVoucherId(null)}
                                >
                                    Bỏ chọn
                                </button>
                            )}
                        </div>

                        {!isAuthenticated ? (
                            <p className="empty-inline">Đăng nhập để sử dụng voucher.</p>
                        ) : voucherLoading ? (
                            <p className="empty-inline">Đang tải voucher khả dụng...</p>
                        ) : voucherError ? (
                            <p className="form-error">{voucherError}</p>
                        ) : voucherOptions.filter(item => item.status === 'available' && item.voucher).length === 0 ? (
                            <p className="empty-inline">Bạn chưa có voucher khả dụng.</p>
                        ) : (
                            <div className="checkout-voucher-list">
                                {voucherOptions
                                    .filter(item => item.status === 'available' && item.voucher)
                                    .map(item => {
                                        const voucher = item.voucher
                                        const selected = Number(activeVoucherId) === Number(item.user_voucher_id)
                                        const minAmount = Number(voucher.min_order_amount || 0)
                                        const subtotal = Number(checkoutPreview?.subtotal || items.reduce((sum, product) => sum + Number(product.price || 0) * Number(product.quantity || 0), 0))
                                        const eligible = subtotal >= minAmount
                                        const discountLabel = voucher.discount_type === 'percent'
                                            ? `Giảm ${Number(voucher.discount_value || 0)}%${voucher.max_discount_amount ? `, tối đa ${formatPrice(voucher.max_discount_amount)}` : ''}`
                                            : `Giảm ${formatPrice(voucher.discount_value || 0)}`

                                        return (
                                            <label
                                                key={item.user_voucher_id}
                                                className={`checkout-voucher-option${selected ? ' selected' : ''}${!eligible ? ' disabled' : ''}`}
                                            >
                                                <input
                                                    type="radio"
                                                    name="checkout-voucher"
                                                    checked={selected}
                                                    disabled={!eligible}
                                                    onChange={() => setActiveVoucherId(item.user_voucher_id)}
                                                />
                                                <span className="checkout-voucher-option-icon">
                                                    <i className="fa-solid fa-ticket" />
                                                </span>
                                                <span className="checkout-voucher-option-info">
                                                    <strong>{voucher.title || voucher.code || 'Voucher Foury'}</strong>
                                                    <small>{discountLabel}</small>
                                                    <small>Đơn tối thiểu {formatPrice(minAmount)}</small>
                                                    {!eligible && <small className="checkout-voucher-ineligible">Chưa đủ giá trị đơn hàng</small>}
                                                </span>
                                                <span className="checkout-voucher-option-status">
                                                    {selected ? 'Đã chọn' : eligible ? 'Chọn' : 'Chưa đủ điều kiện'}
                                                </span>
                                            </label>
                                        )
                                    })}
                            </div>
                        )}
                        {activeVoucherId && checkoutPreview && Number(checkoutPreview.discount_amount || 0) === 0 && !loadingCheckoutPreview && (
                            <p className="checkout-voucher-hint">Voucher chưa được áp dụng. Kiểm tra điều kiện đơn hàng hoặc trạng thái voucher.</p>
                        )}
                    </section>

                    <section className="checkout-section">
                        <h3>Ghi chú</h3>

                        <textarea
                            name="note"
                            rows="3"
                            value={form.note}
                            onChange={handleChange}
                            placeholder="Ghi chú cho người bán (nếu có)"
                        />
                    </section>

                    <section className="checkout-section">
                        <h3>Phương thức thanh toán</h3>

                        <label className="payment-option">
                            <input
                                type="radio"
                                checked={form.payment_method === 'COD'}
                                onChange={() => setForm(prev => ({
                                    ...prev,
                                    payment_method: 'COD',
                                }))}
                            />

                            <span>
                                <strong>Thanh toán khi nhận hàng (COD)</strong>
                                <small>
                                    Thanh toán trực tiếp khi nhận được sản phẩm.
                                </small>
                            </span>
                        </label>
                    </section>

                    {error && (
                        <p className="form-error">{error}</p>
                    )}

                    <button
                        className="primary-button full-button"
                        type="submit"
                        disabled={
                            busy ||
                            !items.length ||
                            loadingAddresses ||
                            !selectedAddressId ||
                            !isAuthenticated ||
                            loadingCheckoutPreview ||
                            !checkoutPreview
                        }
                    >
                        {busy ? 'Đang gửi đơn...' : 'Xác nhận đặt hàng'}
                    </button>
                </form>

                <aside className="checkout-summary">
                    <h2>Đơn hàng của bạn</h2>

                    {items.length > 0 ? (
                        items.map(item => (
                            <div
                                className="summary-item"
                                key={item.id}
                            >
                                <div className="summary-item-main">
                                    <div className="summary-item-thumb">
                                        {item.image ? (
                                            <img
                                                src={resolveMediaUrl(item.image)}
                                                alt={item.name}
                                            />
                                        ) : (
                                            <i className="fa-solid fa-shirt" />
                                        )}
                                    </div>

                                    <span
                                        className="summary-item-name"
                                        title={`${item.name}${item.color ? ` · ${item.color}` : ''}${item.size ? ` / ${item.size}` : ''} × ${item.quantity}`}
                                        style={{
                                            flex: 1,
                                            minWidth: 0,
                                            display: '-webkit-box',
                                            WebkitBoxOrient: 'vertical',
                                            WebkitLineClamp: 2,
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            lineHeight: 1.45,
                                        }}
                                    >
                                        {item.name}
                                        {item.color && ` · ${item.color}`}
                                        {item.size && ` / ${item.size}`}
                                        {' × '}
                                        {item.quantity}
                                    </span>
                                </div>

                                <strong>
                                    {formatPrice(item.price * item.quantity)}
                                </strong>
                            </div>
                        ))
                    ) : (
                        <p className="empty-inline">
                            Giỏ hàng đang trống.
                        </p>
                    )}

                    {activeVoucherId && (
                        <p
                            className="checkout-voucher-note"
                            title={selectedVoucherName || 'Voucher đã áp dụng'}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 7,
                                minWidth: 0,
                                overflow: 'hidden',
                            }}
                        >
                            <i className="fa-solid fa-ticket" />
                            <span
                                style={{
                                    minWidth: 0,
                                    overflow: 'hidden',
                                    whiteSpace: 'nowrap',
                                    textOverflow: 'ellipsis',
                                }}
                            >
                                Đã áp dụng: {selectedVoucherName || 'Voucher của bạn'}
                            </span>
                        </p>
                    )}

                    <div className="summary-total">
                        <span>Tạm tính</span>
                        <strong>
                            {checkoutPreview
                                ? formatPrice(checkoutPreview.subtotal)
                                : loadingCheckoutPreview
                                    ? 'Đang tính...'
                                    : '--'}
                        </strong>
                    </div>

                    {checkoutPreview && Number(checkoutPreview.discount_amount || 0) > 0 && (
                        <div className="summary-total">
                            <span>Giảm giá voucher</span>
                            <strong style={{ color: '#a77c83' }}>
                                -{formatPrice(checkoutPreview.discount_amount)}
                            </strong>
                        </div>
                    )}

                    <div className="summary-total checkout-grand-total">
                        <span>Tổng thanh toán</span>
                        <strong>
                            {checkoutPreview
                                ? formatPrice(checkoutPreview.total)
                                : loadingCheckoutPreview
                                    ? 'Đang tính...'
                                    : '--'}
                        </strong>
                    </div>

                    {checkoutPreviewError && (
                        <p className="form-error">
                            {checkoutPreviewError}
                        </p>
                    )}
                </aside>
            </div>
        </main>
    )
}
