
import { useEffect, useState } from 'react'
import {
    createAddress,
    deleteAddress,
    getAddresses,
    updateAddress
} from '../../services/addressservice.js'

const empty = {
    receiver_name: '',
    receiver_phone: '',
    province: '',
    district: '',
    ward: '',
    street_address: '',
    is_default: false
}

export default function Addresses({ onBack }) {
    const [rows, setRows] = useState([])
    const [form, setForm] = useState(empty)
    const [editing, setEditing] = useState(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')

    async function load() {
        try {
            const data = await getAddresses()
            setRows(data)
            setError('')
        } catch (e) {
            setError(e.message)
        }
    }

    useEffect(() => {
        load()
    }, [])

    async function submit(e) {
        e.preventDefault()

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
            setNotice('Đã lưu địa chỉ nhận hàng.')

            await load()
        } catch (err) {
            setError(err.message)
        } finally {
            setBusy(false)
        }
    }

    function edit(row) {
        setEditing(row.address_id)
        setForm({
            receiver_name: row.receiver_name || '',
            receiver_phone: row.receiver_phone || '',
            province: row.province || '',
            district: row.district || '',
            ward: row.ward || '',
            street_address: row.street_address || '',
            is_default: Boolean(row.is_default)
        })

        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        })
    }

    async function remove(id) {
        if (!window.confirm('Bạn có chắc muốn xóa địa chỉ này?')) {
            return
        }

        try {
            setError('')
            await deleteAddress(id)
            setNotice('Đã xóa địa chỉ.')
            await load()
        } catch (e) {
            setError(e.message)
        }
    }

    return (
        <main className="page-container order-page">
            <button className="back-link" onClick={onBack}>
                ← Quay lại
            </button>

            <header className="store-title">
                <p className="section-eyebrow">MY SOLEÁ</p>
                <h1>Địa chỉ nhận hàng</h1>
                <p>Lưu và quản lý các địa chỉ giao hàng của bạn.</p>
            </header>

            <div className="address-layout">
                <form
                    className="checkout-form address-form"
                    onSubmit={submit}
                >
                    <h2>
                        {editing ? 'Cập nhật địa chỉ' : 'Thêm địa chỉ mới'}
                    </h2>

                    {[
                        ['receiver_name', 'Tên người nhận'],
                        ['receiver_phone', 'Số điện thoại'],
                        ['province', 'Tỉnh / Thành phố'],
                        ['district', 'Quận / Huyện'],
                        ['ward', 'Phường / Xã'],
                        ['street_address', 'Số nhà, tên đường']
                    ].map(([key, label]) => (
                        <label key={key}>
                            {label}

                            {key === 'street_address' ? (
                                <textarea
                                    required
                                    value={form[key]}
                                    onChange={e =>
                                        setForm({
                                            ...form,
                                            [key]: e.target.value
                                        })
                                    }
                                />
                            ) : (
                                <input
                                    required
                                    value={form[key]}
                                    onChange={e =>
                                        setForm({
                                            ...form,
                                            [key]: e.target.value
                                        })
                                    }
                                />
                            )}
                        </label>
                    ))}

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
                                onClick={() => {
                                    setEditing(null)
                                    setForm(empty)
                                    setError('')
                                    setNotice('')
                                }}
                            >
                                Hủy sửa
                            </button>
                        )}
                    </div>
                </form>

                <section className="address-list">
                    <h2>Địa chỉ đã lưu ({rows.length})</h2>

                    {rows.length === 0 ? (
                        <p className="empty-inline">
                            Bạn chưa lưu địa chỉ nào.
                        </p>
                    ) : (
                        rows.map(row => (
                            <article
                                className="address-card"
                                key={row.address_id}
                            >
                                <div>
                                    <strong>{row.receiver_name}</strong>

                                    <span>{row.receiver_phone}</span>

                                    {row.is_default && (
                                        <span className="status-pill status-delivered">
                                            Mặc định
                                        </span>
                                    )}

                                    <p>
                                        {row.street_address}, {row.ward},{' '}
                                        {row.district}, {row.province}
                                    </p>
                                </div>

                                <div className="button-row">
                                    <button
                                        className="text-link"
                                        onClick={() => edit(row)}
                                    >
                                        Sửa
                                    </button>

                                    <button
                                        className="text-link danger-link"
                                        onClick={() => remove(row.address_id)}
                                    >
                                        Xóa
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
