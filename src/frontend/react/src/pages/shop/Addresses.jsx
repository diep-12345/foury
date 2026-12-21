
import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth.js'
import {
    createAddress,
    deleteAddress,
    getAddresses,
    updateAddress,
    setDefaultAddress
} from '../../services/addressService.js'
import {
    getProvinces,
    getWards
} from '../../services/locationService.js'
import {
    ChevronDown,
    Search,
    MapPin,
    Phone,
    Pencil,
    Trash2,
    Crown,
    Home,
    ArrowLeft
} from 'lucide-react'
import '../../styles/Addresses.css'

const empty = {
    receiver_name: '',
    receiver_phone: '',
    province: '',
    ward: '',
    street_address: '',
    is_default: false
}

const normalizeText = (value = '') =>
    value.toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .trim()

export default function Addresses({ onBack, onOpenAuth }) {
    const { isAuthenticated } = useAuth()

    const [rows, setRows] = useState([])
    const [form, setForm] = useState(empty)
    const [editing, setEditing] = useState(null)

    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')

    const [provinces, setProvinces] = useState([])
    const [wards, setWards] = useState([])
    const [selectedProvinceCode, setSelectedProvinceCode] = useState(null)

    const [provinceOpen, setProvinceOpen] = useState(false)
    const [wardOpen, setWardOpen] = useState(false)

    const [provinceSearch, setProvinceSearch] = useState('')
    const [wardSearch, setWardSearch] = useState('')

    const [provinceLoading, setProvinceLoading] = useState(false)
    const [wardLoading, setWardLoading] = useState(false)

    useEffect(() => {
        async function loadProvinces() {
            try {
                setProvinceLoading(true)
                const data = await getProvinces()
                setProvinces(Array.isArray(data) ? data : [])
            } catch (err) {
                setError(err.message || 'Không thể tải tỉnh/thành phố.')
            } finally {
                setProvinceLoading(false)
            }
        }

        loadProvinces()
    }, [])

    async function load() {
        if (!isAuthenticated) {
            setRows([])
            return
        }

        try {
            const data = await getAddresses()
            setRows(Array.isArray(data) ? data : data?.items || [])
            setError('')
        } catch (err) {
            setError(err.message)
        }
    }

    useEffect(() => {
        load()
    }, [isAuthenticated])

    async function selectProvince(province) {
        setForm(prev => ({
            ...prev,
            province: province.name,
            ward: ''
        }))

        setSelectedProvinceCode(province.code)
        setWards([])
        setProvinceOpen(false)
        setWardOpen(false)
        setProvinceSearch('')
        setWardSearch('')
        setError('')

        try {
            setWardLoading(true)

            const data = await getWards(province.code)

            setWards(Array.isArray(data) ? data : [])
        } catch (err) {
            setError(err.message || 'Không thể tải danh sách phường/xã.')
        } finally {
            setWardLoading(false)
        }
    }

    function selectWard(ward) {
        setForm(prev => ({
            ...prev,
            ward: ward.name
        }))

        setWardOpen(false)
        setWardSearch('')
    }

    async function submit(e) {
        e.preventDefault()

        if (!isAuthenticated) {
            onOpenAuth?.()
            return
        }

        setBusy(true)
        setError('')
        setNotice('')

        try {
            if (editing) {
                await updateAddress(editing, form)
            } else {
                await createAddress(form)
            }

            setForm(empty)
            setEditing(null)
            setSelectedProvinceCode(null)
            setWards([])
            setProvinceSearch('')
            setWardSearch('')
            setProvinceOpen(false)
            setWardOpen(false)

            setNotice('Đã lưu địa chỉ nhận hàng.')

            await load()
        } catch (err) {
            setError(err.message || 'Không thể lưu địa chỉ.')
        } finally {
            setBusy(false)
        }
    }

    async function edit(row) {
        setEditing(row.address_id)
        setError('')
        setNotice('')

        setForm({
            receiver_name: row.receiver_name || '',
            receiver_phone: row.receiver_phone || '',
            province: row.province || '',
            ward: row.ward || '',
            street_address: row.street_address || '',
            is_default: Boolean(row.is_default)
        })

        setProvinceOpen(false)
        setWardOpen(false)
        setProvinceSearch('')
        setWardSearch('')
        setWards([])
        setSelectedProvinceCode(null)

        const province = provinces.find(
            item => normalizeText(item.name) === normalizeText(row.province)
        )

        if (province) {
            setSelectedProvinceCode(province.code)

            try {
                setWardLoading(true)

                const data = await getWards(province.code)
                setWards(Array.isArray(data) ? data : [])
            } catch (err) {
                setError(err.message || 'Không thể tải danh sách phường/xã.')
            } finally {
                setWardLoading(false)
            }
        }

        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        })
    }

    function cancelEdit() {
        setEditing(null)
        setForm(empty)
        setSelectedProvinceCode(null)
        setWards([])
        setProvinceOpen(false)
        setWardOpen(false)
        setProvinceSearch('')
        setWardSearch('')
        setError('')
        setNotice('')
    }

    async function remove(id) {
        if (!window.confirm('Bạn có chắc muốn xóa địa chỉ này?')) {
            return
        }

        try {
            setError('')
            setNotice('')

            await deleteAddress(id)

            setNotice('Đã xóa địa chỉ.')
            await load()
        } catch (err) {
            setError(err.message)
        }
    }

    async function makeDefault(id) {
        try {
            setError('')
            setNotice('')

            await setDefaultAddress(id)

            setNotice('Đã đặt địa chỉ mặc định.')
            await load()
        } catch (err) {
            setError(err.message)
        }
    }

    const filteredProvinces = provinces.filter(item =>
        normalizeText(item.name).includes(normalizeText(provinceSearch))
    )

    const filteredWards = wards.filter(item =>
        normalizeText(item.name).includes(normalizeText(wardSearch))
    )

    return (
        <main className="page-container order-page address-page">
            <button
                className="back-link"
                type="button"
                onClick={onBack}
            >
                <ArrowLeft size={18} />
                Quay lại
            </button>

            <header className="store-title">
                <p className="section-eyebrow">MY FOURY</p>
                <h1>Địa chỉ nhận hàng</h1>
                <p>Lưu và quản lý các địa chỉ giao hàng của bạn.</p>

                <div className="address-title-decoration">
                    <span />
                    ✦
                    <span />
                </div>
            </header>

            {!isAuthenticated && (
                <p className="form-error">
                    Bạn cần đăng nhập để xem hoặc thêm địa chỉ.{' '}
                    {onOpenAuth && (
                        <button
                            className="text-link"
                            type="button"
                            onClick={onOpenAuth}
                        >
                            Đăng nhập
                        </button>
                    )}
                </p>
            )}

            <div className="address-layout">
                <form
                    className="checkout-form address-form"
                    onSubmit={submit}
                >
                    <h2>
                        <span className="address-heading-icon">
                            <MapPin size={24} />
                        </span>
                        {editing ? 'Cập nhật địa chỉ' : 'Thêm địa chỉ mới'}
                    </h2>

                    <label>
                        Tên người nhận <span className="required-mark">*</span>
                        <input
                            required
                            value={form.receiver_name}
                            placeholder="Nhập tên người nhận"
                            onChange={e =>
                                setForm({
                                    ...form,
                                    receiver_name: e.target.value
                                })
                            }
                        />
                    </label>

                    <label>
                        Số điện thoại <span className="required-mark">*</span>
                        <input
                            required
                            type="tel"
                            value={form.receiver_phone}
                            placeholder="Nhập số điện thoại"
                            onChange={e =>
                                setForm({
                                    ...form,
                                    receiver_phone: e.target.value
                                })
                            }
                        />
                    </label>

                    <div className="address-location-grid">
                        <label>
                            Tỉnh / Thành phố <span className="required-mark">*</span>

                            <div className="address-location-dropdown">
                                <button
                                    type="button"
                                    className={`address-location-trigger ${provinceOpen ? 'active' : ''}`}
                                    onClick={() => {
                                        setProvinceOpen(!provinceOpen)
                                        setWardOpen(false)
                                    }}
                                >
                                    <span className={!form.province ? 'placeholder' : ''}>
                                        {form.province || 'Chọn tỉnh / thành phố'}
                                    </span>

                                    <ChevronDown
                                        size={19}
                                        className={provinceOpen ? 'rotated' : ''}
                                    />
                                </button>

                                {provinceOpen && (
                                    <div className="address-location-menu">
                                        <div className="address-location-search">
                                            <Search size={17} />

                                            <input
                                                autoFocus
                                                placeholder="Gõ để tìm tỉnh / thành phố..."
                                                value={provinceSearch}
                                                onChange={e =>
                                                    setProvinceSearch(e.target.value)
                                                }
                                            />
                                        </div>

                                        <div className="address-location-options">
                                            {provinceLoading ? (
                                                <p>Đang tải tỉnh/thành phố...</p>
                                            ) : filteredProvinces.length > 0 ? (
                                                filteredProvinces.map(item => (
                                                    <button
                                                        type="button"
                                                        key={item.code}
                                                        className={
                                                            form.province === item.name
                                                                ? 'selected'
                                                                : ''
                                                        }
                                                        onClick={() => selectProvince(item)}
                                                    >
                                                        {item.name}
                                                    </button>
                                                ))
                                            ) : (
                                                <p>Không tìm thấy tỉnh/thành phố.</p>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </label>

                        <label>
                            Phường / Xã <span className="required-mark">*</span>

                            <div className="address-location-dropdown">
                                <button
                                    type="button"
                                    className={`address-location-trigger ${wardOpen ? 'active' : ''}`}
                                    disabled={!form.province || wardLoading}
                                    onClick={() => {
                                        setWardOpen(!wardOpen)
                                        setProvinceOpen(false)
                                    }}
                                >
                                    <span className={!form.ward ? 'placeholder' : ''}>
                                        {wardLoading
                                            ? 'Đang tải phường/xã...'
                                            : form.ward || 'Chọn phường / xã'}
                                    </span>

                                    <ChevronDown
                                        size={19}
                                        className={wardOpen ? 'rotated' : ''}
                                    />
                                </button>

                                {wardOpen && (
                                    <div className="address-location-menu">
                                        <div className="address-location-search">
                                            <Search size={17} />

                                            <input
                                                autoFocus
                                                placeholder="Gõ để tìm phường / xã..."
                                                value={wardSearch}
                                                onChange={e =>
                                                    setWardSearch(e.target.value)
                                                }
                                            />
                                        </div>

                                        <div className="address-location-options">
                                            {wardLoading ? (
                                                <p>Đang tải phường/xã...</p>
                                            ) : filteredWards.length > 0 ? (
                                                filteredWards.map(item => (
                                                    <button
                                                        type="button"
                                                        key={item.code}
                                                        className={
                                                            form.ward === item.name
                                                                ? 'selected'
                                                                : ''
                                                        }
                                                        onClick={() => selectWard(item)}
                                                    >
                                                        {item.name}
                                                    </button>
                                                ))
                                            ) : (
                                                <p>
                                                    {selectedProvinceCode
                                                        ? 'Không tìm thấy phường/xã.'
                                                        : 'Vui lòng chọn tỉnh/thành phố trước.'}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </label>
                    </div>

                    <label>
                        Số nhà, tên đường <span className="required-mark">*</span>
                        <textarea
                            required
                            value={form.street_address}
                            placeholder="Nhập số nhà, tên đường..."
                            onChange={e =>
                                setForm({
                                    ...form,
                                    street_address: e.target.value
                                })
                            }
                        />
                    </label>

                    <label className="inline-check">
                        <input
                            type="checkbox"
                            checked={form.is_default}
                            onChange={e =>
                                setForm({
                                    ...form,
                                    is_default: e.target.checked
                                })
                            }
                        />
                        Đặt làm địa chỉ mặc định
                    </label>

                    {error && (
                        <p className="form-error">{error}</p>
                    )}

                    {notice && (
                        <p className="form-success">{notice}</p>
                    )}

                    <div className="button-row">
                        <button
                            type="submit"
                            className="primary-button"
                            disabled={busy}
                        >
                            {busy
                                ? 'Đang lưu...'
                                : editing
                                    ? 'Cập nhật địa chỉ'
                                    : 'Lưu địa chỉ'}
                        </button>

                        {editing && (
                            <button
                                type="button"
                                className="secondary-button"
                                onClick={cancelEdit}
                            >
                                Hủy sửa
                            </button>
                        )}
                    </div>
                </form>

                <section className="address-list">
                    <h2>
                        <span className="address-heading-icon">
                            <Home size={23} />
                        </span>
                        Địa chỉ đã lưu ({rows.length})
                    </h2>

                    {rows.length === 0 ? (
                        <div className="address-empty">
                            <MapPin size={35} />
                            <p>Bạn chưa lưu địa chỉ nào.</p>
                            <span>Hãy thêm địa chỉ nhận hàng đầu tiên nhé!</span>
                        </div>
                    ) : (
                        rows.map(row => (
                            <article
                                className={`address-card ${row.is_default ? 'is-default' : ''}`}
                                key={row.address_id}
                            >
                                <div className="address-card-content">
                                    <div className="address-card-name">
                                        <MapPin size={21} />

                                        <strong>{row.receiver_name}</strong>

                                        {row.is_default && (
                                            <span className="status-pill status-delivered">
                                                <Crown size={14} />
                                                Mặc định
                                            </span>
                                        )}
                                    </div>

                                    <div className="address-card-phone">
                                        <Phone size={18} />
                                        <span>{row.receiver_phone}</span>
                                    </div>

                                    <div className="address-card-location">
                                        <MapPin size={18} />
                                        <p>
                                            {[
                                                row.street_address,
                                                row.ward,
                                                row.province
                                            ].filter(Boolean).join(', ')}
                                        </p>
                                    </div>
                                </div>

                                <div className="address-card-actions">
                                    {!row.is_default && (
                                        <button
                                            type="button"
                                            className="text-link"
                                            onClick={() => makeDefault(row.address_id)}
                                        >
                                            Đặt mặc định
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        className="address-icon-button"
                                        onClick={() => edit(row)}
                                        title="Sửa địa chỉ"
                                        aria-label="Sửa địa chỉ"
                                    >
                                        <Pencil size={19} />
                                    </button>

                                    <button
                                        type="button"
                                        className="address-icon-button danger"
                                        onClick={() => remove(row.address_id)}
                                        title="Xóa địa chỉ"
                                        aria-label="Xóa địa chỉ"
                                    >
                                        <Trash2 size={19} />
                                    </button>
                                </div>
                            </article>
                        ))
                    )}
                </section>
            </div>
        </main>
    )
}
