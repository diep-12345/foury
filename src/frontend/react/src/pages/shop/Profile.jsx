
import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import {
    changePassword,
    getMyMembership,
    getMembershipTiers,
    updateMyProfile,
} from '../../services/profileService.js'

const tierNames = {
    bronze: 'Đồng',
    silver: 'Bạc',
    gold: 'Vàng',
    diamond: 'Kim cương',
}

function formatCompactMoney(value) {
    const amount = Number(value || 0)
    return new Intl.NumberFormat('vi-VN', {
        maximumFractionDigits: 0,
    }).format(amount) + 'đ'
}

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
    const [showOldPassword, setShowOldPassword] = useState(false)
    const [showNewPassword, setShowNewPassword] = useState(false)
    const [membership, setMembership] = useState(null)
    const [membershipLoading, setMembershipLoading] = useState(false)
    const [tiers, setTiers] = useState([])
    const [showTierBenefits, setShowTierBenefits] = useState(false)
    
    useEffect(() => {
        setForm({
            full_name: user?.full_name || '',
            phone: user?.phone || '',
            avatar_url: user?.avatar_url || '',
        })
    }, [user])

    useEffect(() => {
        if (!user) {
            setMembership(null)
            return
        }

        let active = true
        setMembershipLoading(true)

        getMyMembership()
            .then(data => {
                if (active) setMembership(data)
            })
            .catch(() => {
                if (active) setMembership(null)
            })
            .finally(() => {
                if (active) setMembershipLoading(false)
            })

        getMembershipTiers()
            .then(data => {
                if (active) setTiers(Array.isArray(data) ? data : [])
            })
            .catch(() => {
                if (active) setTiers([])
            })

        return () => {
            active = false
        }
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
                <p className="section-eyebrow">MY FOURY</p>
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

                <section className={`profile-content${tab === 'profile' ? ' profile-overview' : ''}`}>
                    {tab === 'profile' ? (
                        <div className="profile-overview-grid">
                            <aside className="profile-membership-card">
                                {membershipLoading ? (
                                    <p className="profile-membership-loading">Đang tải hạng thành viên...</p>
                                ) : membership ? (
                                    <>
                                        <div className="profile-membership-header">
                                            <div className="profile-tier-icon">
                                                <i className="fa-solid fa-crown" />
                                            </div>
                                            <div>
                                                <span>Hạng thành viên</span>
                                                <strong>
                                                    {tierNames[membership.current_tier.code] || membership.current_tier.name}
                                                </strong>
                                            </div>
                                            <button
                                                type="button"
                                                className="profile-tier-view"
                                                onClick={() => setShowTierBenefits(current => !current)}
                                            >
                                                Xem quyền lợi hạng
                                                <i className="fa-solid fa-chevron-right" />
                                            </button>
                                        </div>

                                        <div className="profile-membership-stats">
                                            <div>
                                                <i className="fa-solid fa-cart-shopping" />
                                                <span>
                                                    <strong>{formatCompactMoney(membership.total_spent)}</strong>
                                                    <small>Tổng chi tiêu</small>
                                                </span>
                                            </div>
                                            <div>
                                                <i className="fa-solid fa-bag-shopping" />
                                                <span>
                                                    <strong>{membership.completed_orders_count}</strong>
                                                    <small>Đơn thành công</small>
                                                </span>
                                            </div>
                                        </div>

                                        {membership.next_tier ? (
                                            <div className="profile-tier-progress">
                                                <div className="profile-tier-progress-title">
                                                    <strong>
                                                        Tiến độ lên hạng {tierNames[membership.next_tier.code] || membership.next_tier.name}
                                                    </strong>
                                                    <span>
                                                        Còn {formatCompactMoney(membership.remaining_spent)}
                                                    </span>
                                                </div>
                                                <div className="profile-tier-progress-track">
                                                    <span
                                                        style={{
                                                            width: `${Math.max(
                                                                membership.progress_spent_percent,
                                                                membership.progress_orders_percent
                                                            )}%`,
                                                        }}
                                                    />
                                                </div>
                                                <p>
                                                    Cần thêm {formatCompactMoney(membership.remaining_spent)} và {membership.remaining_orders} đơn thành công.
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="profile-tier-progress profile-tier-max">
                                                <strong>Bạn đang ở hạng cao nhất</strong>
                                                <p>Tiếp tục mua sắm để giữ hạng và nhận ưu đãi.</p>
                                            </div>
                                        )}

                                        {showTierBenefits && (
                                            <div className="profile-tier-benefits">
                                                <div className="profile-tier-benefits-heading">
                                                    <strong>Quyền lợi hạng {tierNames[membership.current_tier.code] || membership.current_tier.name}</strong>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowTierBenefits(false)}
                                                        aria-label="Đóng quyền lợi hạng"
                                                    >
                                                        <i className="fa-solid fa-xmark" />
                                                    </button>
                                                </div>
                                                <p>
                                                    {membership.current_tier.description ||
                                                        'Nhận voucher và ưu đãi dành riêng cho hạng thành viên của bạn.'}
                                                </p>
                                                {tiers.length > 0 && (
                                                    <div className="profile-tier-benefit-list">
                                                        {tiers.map(tier => (
                                                            <div
                                                                className={
                                                                    tier.tier_id === membership.current_tier.tier_id
                                                                        ? 'current'
                                                                        : ''
                                                                }
                                                                key={tier.tier_id}
                                                            >
                                                                <strong>{tierNames[tier.code] || tier.name}</strong>
                                                                <span>
                                                                    {formatCompactMoney(tier.min_spent)} · {tier.min_orders} đơn
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <p className="profile-membership-loading">Chưa có dữ liệu hạng thành viên.</p>
                                )}
                            </aside>

                            <form className="profile-info-card" onSubmit={saveProfile}>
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
                        </div>
                    ) : (
                        <form onSubmit={savePassword}>
                            <h2>Đổi mật khẩu</h2>
                            <p className="form-intro">
                                Mật khẩu mới cần có ít nhất 8 ký tự.
                            </p>

                           <label>
    Mật khẩu hiện tại
    <div className="password-field">
        <input
            type={showOldPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password.old_password}
            onChange={(event) =>
                setPassword({ ...password, old_password: event.target.value })
            }
            required
        />
        <button type="button" className="password-toggle" onClick={() => setShowOldPassword(v => !v)}>
            <i className={showOldPassword ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye'} />
        </button>
    </div>
</label>

<label>
    Mật khẩu mới
    <div className="password-field">
        <input
            type={showNewPassword ? 'text' : 'password'}
            autoComplete="new-password"
            minLength={8}
            value={password.new_password}
            onChange={(event) =>
                setPassword({ ...password, new_password: event.target.value })
            }
            required
        />
        <button type="button" className="password-toggle" onClick={() => setShowNewPassword(v => !v)}>
            <i className={showNewPassword ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye'} />
        </button>
    </div>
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
