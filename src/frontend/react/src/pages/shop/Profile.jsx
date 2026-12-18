
import { useEffect, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { resolveMediaUrl } from '../../services/apiClient.js'
import {
    changePassword,
    updateMyProfile,
} from '../../services/profileService.js'

export default function Profile({ onNavigate }) {
    const { user, refreshProfile, logout } = useAuth()

    const [form, setForm] = useState({
        full_name: user?.full_name || '',
        phone: user?.phone || '',
        avatar_url: user?.avatar_url || '',
    })

    const [password, setPassword] = useState({
        old_password: '',
        new_password: '',
    })

    const [message, setMessage] = useState('')
    const [error, setError] = useState('')
    const [tab, setTab] = useState('profile')
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        setForm({
            full_name: user?.full_name || '',
            phone: user?.phone || '',
            avatar_url: user?.avatar_url || '',
        })
    }, [user])

    function clearNotice() {
        setMessage('')
        setError('')
    }

    async function saveProfile(event) {
        event.preventDefault()
        clearNotice()
        setBusy(true)

        try {
            await updateMyProfile(form)
            await refreshProfile()
            setMessage('Thông tin cá nhân đã được cập nhật.')
        } catch (err) {
            setError(err.message || 'Không thể cập nhật thông tin.')
        } finally {
            setBusy(false)
        }
    }

    async function savePassword(event) {
        event.preventDefault()
        clearNotice()

        if (password.old_password === password.new_password) {
            setError('Mật khẩu mới phải khác mật khẩu hiện tại.')
            return
        }

        setBusy(true)

        try {
            await changePassword(password)

            setPassword({
                old_password: '',
                new_password: '',
            })

            setMessage('Đổi mật khẩu thành công. Đang đăng xuất để bảo vệ tài khoản...')

            await logout()
        } catch (err) {
            setError(err.message || 'Không thể đổi mật khẩu.')
        } finally {
            setBusy(false)
        }
    }

    return (
        <main className="page-container profile-page">
            <div className="store-title">
                <p className="section-eyebrow">MY SOLEÁ</p>
                <h1>Tài khoản của bạn</h1>
                <p>Quản lý thông tin và bảo mật tài khoản.</p>
            </div>

            <div className="profile-layout">
                <aside className="profile-sidebar">
                    <div className="profile-user">
                        <div className="profile-avatar">
                            {user?.avatar_url ? (
                                <img src={resolveMediaUrl(user.avatar_url)} alt={user.full_name} />
                            ) : (
                                <i className="fa-regular fa-user" />
                            )}
                        </div>

                        <strong>{user?.full_name}</strong>
                        <span>{user?.email}</span>
                    </div>

                    <button
                        className={tab === 'profile' ? 'active' : ''}
                        onClick={() => {
                            setTab('profile')
                            clearNotice()
                        }}
                    >
                        Thông tin cá nhân
                    </button>

                    <button
                        className={tab === 'password' ? 'active' : ''}
                        onClick={() => {
                            setTab('password')
                            clearNotice()
                        }}
                    >
                        Đổi mật khẩu
                    </button>

                    <button onClick={() => onNavigate?.('orders')}>
                        Đơn hàng của tôi
                    </button>

                    <button onClick={() => onNavigate?.('favorites')}>
                        Sản phẩm yêu thích
                    </button>

                    <button onClick={() => onNavigate?.('addresses')}>
                        Địa chỉ giao hàng
                    </button>

                    <button onClick={() => onNavigate?.('reviews')}>
                        Đánh giá của tôi
                    </button>

                    <button onClick={() => onNavigate?.('returns')}>
                        Yêu cầu hoàn hàng
                    </button>

                    <div className="profile-role">
                        Vai trò: {user?.role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
                    </div>
                </aside>

                <section className="profile-content">
                    {tab === 'profile' ? (
                        <form onSubmit={saveProfile}>
                            <h2>Thông tin cá nhân</h2>
                            <p className="form-intro">
                                Các thông tin dưới đây được đồng bộ với tài khoản của bạn.
                            </p>

                            <label>
                                Họ và tên
                                <input
                                    value={form.full_name}
                                    onChange={(event) =>
                                        setForm({ ...form, full_name: event.target.value })
                                    }
                                    minLength={2}
                                    maxLength={100}
                                    required
                                />
                            </label>

                            <label>
                                Email
                                <input value={user?.email || ''} readOnly disabled />
                            </label>

                            <label>
                                Số điện thoại
                                <input
                                    type="tel"
                                    value={form.phone}
                                    onChange={(event) =>
                                        setForm({ ...form, phone: event.target.value })
                                    }
                                    pattern="(03|05|07|08|09)[0-9]{8}"
                                    required
                                />
                            </label>

                            <label>
                                Đường dẫn ảnh đại diện
                                <input
                                    type="url"
                                    value={form.avatar_url}
                                    onChange={(event) =>
                                        setForm({ ...form, avatar_url: event.target.value })
                                    }
                                    placeholder="https://..."
                                />
                            </label>

                            <button className="primary-button" disabled={busy}>
                                {busy ? 'Đang lưu...' : 'Lưu thay đổi'}
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={savePassword}>
                            <h2>Đổi mật khẩu</h2>
                            <p className="form-intro">
                                Mật khẩu mới cần có ít nhất 8 ký tự.
                            </p>

                            <label>
                                Mật khẩu hiện tại
                                <input
                                    type="password"
                                    autoComplete="current-password"
                                    value={password.old_password}
                                    onChange={(event) =>
                                        setPassword({
                                            ...password,
                                            old_password: event.target.value,
                                        })
                                    }
                                    required
                                />
                            </label>

                            <label>
                                Mật khẩu mới
                                <input
                                    type="password"
                                    autoComplete="new-password"
                                    minLength={8}
                                    value={password.new_password}
                                    onChange={(event) =>
                                        setPassword({
                                            ...password,
                                            new_password: event.target.value,
                                        })
                                    }
                                    required
                                />
                            </label>

                            <button className="primary-button" disabled={busy}>
                                {busy ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
                            </button>
                        </form>
                    )}

                    {error && <p className="form-error">{error}</p>}
                    {message && <p className="form-success">{message}</p>}
                </section>
            </div>
        </main>
    )
}
