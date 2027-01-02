
import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import { getMyVouchers } from '../../services/voucherService.js'
import {
    changePassword,
    getMyMembership,
    updateMyProfile,
    uploadAvatar,
} from '../../services/profileService.js'
import '../../styles/Profile.css'
import Reviews from './Reviews.jsx'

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

export default function Profile({ onNavigate, onOpenProduct, initialTab = 'profile' }) {
    const { user, refreshProfile, logout } = useAuth()

    const [form, setForm] = useState({
        full_name: user?.full_name || '',
        phone: user?.phone || '',
        avatar_url: user?.avatar_url || '',
    })

    const [avatarFile, setAvatarFile] = useState(null)
    const [avatarPreview, setAvatarPreview] = useState('')
    const [password, setPassword] = useState({
        old_password: '',
        new_password: '',
    })

    const [message, setMessage] = useState('')
    const [error, setError] = useState('')
    const [tab, setTab] = useState(initialTab)
    const [busy, setBusy] = useState(false)
    const [showOldPassword, setShowOldPassword] = useState(false)
    const [showNewPassword, setShowNewPassword] = useState(false)
    const [membership, setMembership] = useState(null)
    const [membershipLoading, setMembershipLoading] = useState(false)
    const [vouchers, setVouchers] = useState([])
    const [vouchersLoading, setVouchersLoading] = useState(false)
    const [visibleVoucherCount, setVisibleVoucherCount] = useState(3)
    const [copiedVoucherId, setCopiedVoucherId] = useState(null)
    const [showTierBenefits, setShowTierBenefits] = useState(false)
    const [showMembershipDetails, setShowMembershipDetails] = useState(false)

    useEffect(() => {
        setForm({
            full_name: user?.full_name || '',
            phone: user?.phone || '',
            avatar_url: user?.avatar_url || '',
        })
        setAvatarFile(null)
        setAvatarPreview('')
    }, [user])

    useEffect(() => {
        if (!avatarFile) {
            setAvatarPreview('')
            return
        }

        const previewUrl = URL.createObjectURL(avatarFile)
        setAvatarPreview(previewUrl)

        return () => URL.revokeObjectURL(previewUrl)
    }, [avatarFile])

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

        setVisibleVoucherCount(3)
        setVouchersLoading(true)
        getMyVouchers()
            .then(data => {
                if (active) setVouchers(Array.isArray(data) ? data : [])
            })
            .catch(() => {
                if (active) setVouchers([])
            })
            .finally(() => {
                if (active) setVouchersLoading(false)
            })

        return () => {
            active = false
        }
    }, [user])

    function clearNotice() {
        setMessage('')
        setError('')
    }

    function handleAvatarChange(event) {
        clearNotice()

        const file = event.target.files?.[0]
        if (!file) return

        const allowedTypes = [
            'image/jpg',
            'image/jpeg',
            'image/png',
        ]

        if (!allowedTypes.includes(file.type)) {
            setError('Ảnh phải có định dạng JPG, JPEG hoặc PNG.')
            event.target.value = ''
            return
        }

        if (file.size > 5 * 1024 * 1024) {
            setError('Dung lượng ảnh không được vượt quá 5MB.')
            event.target.value = ''
            return
        }

        setAvatarFile(file)
    }

    async function saveProfile(event) {
        event.preventDefault()
        clearNotice()
        setBusy(true)

        try {
            let avatarUrl = form.avatar_url

            if (avatarFile) {
                const uploadResult = await uploadAvatar(avatarFile)
                avatarUrl = uploadResult.image_url

                if (!avatarUrl) {
                    throw new Error('Máy chủ không trả về đường dẫn ảnh.')
                }
            }

            await updateMyProfile({
                full_name: form.full_name.trim(),
                phone: form.phone.trim(),
                avatar_url: avatarUrl || null,
            })

            await refreshProfile()

            setForm(current => ({
                ...current,
                avatar_url: avatarUrl || '',
            }))

            setAvatarFile(null)
            setAvatarPreview('')
            setMessage('Thông tin cá nhân đã được cập nhật.')
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                err.message ||
                'Không thể cập nhật thông tin.'
            )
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

        if (password.new_password.length < 8) {
            setError('Mật khẩu mới cần có ít nhất 8 ký tự.')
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
            setError(
                err.response?.data?.detail ||
                err.message ||
                'Không thể đổi mật khẩu.'
            )
        } finally {
            setBusy(false)
        }
    }

    function formatVoucherDiscount(voucher) {
        const value = Number(voucher?.discount_value || 0)
        return voucher?.discount_type === 'percent'
            ? `${value}%`
            : formatCompactMoney(value)
    }

    function getVoucherStatus(item) {
        if (item.status === 'used') return 'Đã sử dụng'
        if (item.status === 'expired') return 'Đã hết hạn'

        const now = new Date()
        const startAt = new Date(item.voucher?.start_at)
        const endAt = new Date(item.voucher?.end_at)

        if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
            return 'Chưa xác định'
        }
        if (now < startAt) return 'Chưa có hiệu lực'
        if (now > endAt) return 'Hết hạn'
        return 'Có thể sử dụng'
    }

    async function copyVoucherCode(item) {
        const code = item?.voucher?.code
        if (!code) return

        try {
            await navigator.clipboard.writeText(code)
            setCopiedVoucherId(item.user_voucher_id)
            window.setTimeout(() => setCopiedVoucherId(null), 1800)
        } catch {
            setError('Không thể sao chép mã voucher. Hãy sao chép thủ công.')
        }
    }

    const displayedAvatar = avatarPreview
        ? avatarPreview
        : form.avatar_url
            ? resolveMediaUrl(form.avatar_url)
            : ''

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
                        <div className="profile-avatar-wrapper">
                            <div className="profile-tier-badge" title="Hạng thành viên">
                                <i className="fa-solid fa-crown" />
                            </div>

                            <div className="profile-avatar">
                                {displayedAvatar ? (
                                    <img
                                        src={displayedAvatar}
                                        alt={user?.full_name || 'Ảnh đại diện'}
                                    />
                                ) : (
                                    <i className="fa-regular fa-user" />
                                )}
                            </div>
                        </div>

                        <strong>{user?.full_name || 'Tài khoản'}</strong>
                        <span>{user?.email}</span>

                        <button
                            type="button"
                            className={`profile-view-tier-button${showMembershipDetails ? ' active' : ''}`}
                            onClick={() => {
                                setTab('profile')
                                setShowMembershipDetails(current => !current)
                                setShowTierBenefits(false)
                                clearNotice()
                            }}
                        >
                            <i className="fa-solid fa-crown" />
                            {showMembershipDetails ? 'Ẩn hạng thành viên' : 'Xem hạng thành viên'}
                        </button>
                    </div>

                    <nav className="profile-nav">
                        <button
                            type="button"
                            className={tab === 'profile' && !showMembershipDetails ? 'active' : ''}
                            onClick={() => {
                                setTab('profile')
                                setShowMembershipDetails(false)
                                setShowTierBenefits(false)
                                clearNotice()
                            }}
                        >
                            Thông tin cá nhân
                        </button>


                        <button
                            type="button"
                            className={tab === 'password' ? 'active' : ''}
                            onClick={() => {
                                setTab('password')
                                clearNotice()
                            }}
                        >
                            Đổi mật khẩu
                        </button>

                        <button type="button" onClick={() => onNavigate?.('orders')}>
                            Đơn hàng của tôi
                        </button>

                        <button type="button" onClick={() => onNavigate?.('favorites')}>
                            Tủ đồ yêu thích
                        </button>

                        <button type="button" onClick={() => onNavigate?.('addresses')}>
                            Địa chỉ giao hàng
                        </button>

                        <button
                            type="button"
                            className={tab === 'reviews' ? 'active' : ''}
                            onClick={() => {
                                setTab('reviews')
                                clearNotice()
                            }}
                        >
                            Đánh giá của tôi
                        </button>

                        <button type="button" onClick={() => onNavigate?.('returns')}>
                            Yêu cầu hoàn hàng
                        </button>

                    </nav>

                    <div className="profile-role">
                        Vai trò: {user?.role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
                    </div>
                </aside>

                <section className={`profile-content${tab === 'profile' ? ' profile-overview' : ''}`}>
                    {tab === 'profile' ? (
                        <div className="profile-overview-grid">
                            {showMembershipDetails && (
                            <aside className="profile-membership-card">
                                {membershipLoading ? (
                                    <p className="profile-membership-loading">
                                        Đang tải hạng thành viên...
                                    </p>
                                ) : membership ? (
                                    <>
                                        <div className="profile-membership-header">
                                            <div className="profile-tier-icon">
                                                <i className="fa-solid fa-crown" />
                                            </div>

                                            <div>
                                                <span>Hạng thành viên</span>
                                                <strong>
                                                    {tierNames[membership.current_tier.code] ||
                                                        membership.current_tier.name}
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
                                                    <strong>
                                                        {formatCompactMoney(membership.total_spent)}
                                                    </strong>
                                                    <small>Tổng chi tiêu</small>
                                                </span>
                                            </div>

                                            <div>
                                                <i className="fa-solid fa-bag-shopping" />
                                                <span>
                                                    <strong>
                                                        {membership.completed_orders_count}
                                                    </strong>
                                                    <small>Đơn thành công</small>
                                                </span>
                                            </div>
                                        </div>

                                        {membership.next_tier ? (
                                            <div className="profile-tier-progress">
                                                <div className="profile-tier-progress-title">
                                                    <strong>
                                                        Tiến độ lên hạng{' '}
                                                        {tierNames[membership.next_tier.code] ||
                                                            membership.next_tier.name}
                                                    </strong>
                                                    <span>
                                                        Còn {formatCompactMoney(membership.remaining_spent)}
                                                    </span>
                                                </div>

                                                <div className="profile-tier-progress-track">
                                                    <span
                                                        style={{
                                                            width: `${Math.max(
                                                                membership.progress_spent_percent || 0,
                                                                membership.progress_orders_percent || 0
                                                            )}%`,
                                                        }}
                                                    />
                                                </div>

                                                <p>
                                                    Cần thêm {formatCompactMoney(membership.remaining_spent)} và{' '}
                                                    {membership.remaining_orders} đơn thành công.
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="profile-tier-progress profile-tier-max">
                                                <strong>Bạn đang ở hạng cao nhất</strong>
                                                <p>
                                                    Tiếp tục mua sắm để giữ hạng và nhận ưu đãi.
                                                </p>
                                            </div>
                                        )}

                                        {showTierBenefits && (
                                            <div className="profile-tier-benefits">
                                                <div className="profile-tier-benefits-heading">
                                                    <strong>
                                                        Quyền lợi hạng{' '}
                                                        {tierNames[membership.current_tier.code] ||
                                                            membership.current_tier.name}
                                                    </strong>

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

                                                <div className="profile-voucher-section">
                                                    <div className="profile-voucher-section-heading">
                                                        <strong>Voucher đã được cấp</strong>
                                                        <span>{vouchers.length} voucher</span>
                                                    </div>

                                                    {vouchersLoading ? (
                                                        <p className="profile-voucher-empty">Đang tải voucher...</p>
                                                    ) : vouchers.length === 0 ? (
                                                        <p className="profile-voucher-empty">Bạn chưa có voucher nào được cấp.</p>
                                                    ) : (
                                                        <>
                                                            <div className="profile-voucher-list">
                                                                {vouchers.slice(0, visibleVoucherCount).map(item => {
                                                                    const voucher = item.voucher || {}
                                                                    const status = getVoucherStatus(item)
                                                                    const usable = status === 'Có thể sử dụng'
                                                                    return (
                                                                        <article className={`profile-voucher-card${usable ? '' : ' is-unavailable'}`} key={item.user_voucher_id}>
                                                                            <div className="profile-voucher-main">
                                                                                <div className="profile-voucher-discount">
                                                                                    {formatVoucherDiscount(voucher)}
                                                                                    <small>{voucher.discount_type === 'percent' ? 'GIẢM GIÁ' : 'GIẢM TRỰC TIẾP'}</small>
                                                                                </div>
                                                                                <div className="profile-voucher-info">
                                                                                    <strong>{voucher.title || voucher.code || 'Voucher Foury'}</strong>
                                                                                    <span className="profile-voucher-code">{voucher.code}</span>
                                                                                    {voucher.description && <p>{voucher.description}</p>}
                                                                                </div>
                                                                                <span className={`profile-voucher-status${usable ? ' available' : ''}`}>{status}</span>
                                                                            </div>
                                                                            <div className="profile-voucher-meta">
                                                                                <span>Đơn tối thiểu: {formatCompactMoney(voucher.min_order_amount)}</span>
                                                                                {voucher.max_discount_amount != null && <span>Giảm tối đa: {formatCompactMoney(voucher.max_discount_amount)}</span>}
                                                                                <span>HSD: {voucher.end_at ? new Date(voucher.end_at).toLocaleDateString('vi-VN') : '—'}</span>
                                                                            </div>
                                                                            <button type="button" className="profile-voucher-copy" onClick={() => copyVoucherCode(item)} disabled={!voucher.code}>
                                                                                <i className="fa-regular fa-copy" />
                                                                                {copiedVoucherId === item.user_voucher_id ? 'Đã sao chép' : 'Sao chép mã'}
                                                                            </button>
                                                                        </article>
                                                                    )
                                                                })}
                                                            </div>
                                                            {visibleVoucherCount < vouchers.length && (
                                                                <button type="button" className="profile-voucher-more" onClick={() => setVisibleVoucherCount(count => count + 3)}>
                                                                    Xem thêm 3 voucher
                                                                    <i className="fa-solid fa-chevron-down" />
                                                                </button>
                                                            )}
                                                            {visibleVoucherCount > 3 && (
                                                                <button type="button" className="profile-voucher-less" onClick={() => setVisibleVoucherCount(3)}>Thu gọn</button>
                                                            )}
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <p className="profile-membership-loading">
                                        Chưa có dữ liệu hạng thành viên.
                                    </p>
                                )}
                            </aside>
                            )}

                            {!showMembershipDetails && (
                                <form className="profile-info-card" onSubmit={saveProfile}>
                                <h2>Thông tin cá nhân</h2>

                                <p className="form-intro">
                                    Các thông tin dưới đây được đồng bộ với tài khoản của bạn.
                                </p>

                                <div className="profile-avatar-upload">
                                    <div className="profile-avatar-preview">
                                        {displayedAvatar ? (
                                            <img
                                                src={displayedAvatar}
                                                alt="Ảnh đại diện xem trước"
                                            />
                                        ) : (
                                            <i className="fa-regular fa-user" />
                                        )}
                                    </div>

                                    <div className="profile-avatar-upload-info">
                                        <strong>Ảnh đại diện</strong>

                                        <label className="profile-avatar-upload-button">
                                            <i className="fa-solid fa-camera" />
                                            {avatarFile ? 'Chọn ảnh khác' : 'Tải ảnh lên'}

                                            <input
                                                type="file"
                                                accept="image/jpg,image/jpep,image/png"
                                                onChange={handleAvatarChange}
                                                disabled={busy}
                                                hidden
                                            />
                                        </label>

                                        {avatarFile && (
                                            <button
                                                type="button"
                                                className="profile-avatar-remove"
                                                onClick={() => setAvatarFile(null)}
                                                disabled={busy}
                                            >
                                                Hủy ảnh đã chọn
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <label>
                                    Họ và tên
                                    <input
                                        value={form.full_name}
                                        onChange={event =>
                                            setForm({
                                                ...form,
                                                full_name: event.target.value,
                                            })
                                        }
                                        minLength={2}
                                        maxLength={100}
                                        required
                                    />
                                </label>

                                <label>
                                    Email
                                    <input
                                        value={user?.email || ''}
                                        readOnly
                                        disabled
                                    />
                                </label>

                                <label>
                                    Số điện thoại
                                    <input
                                        type="tel"
                                        value={form.phone}
                                        onChange={event =>
                                            setForm({
                                                ...form,
                                                phone: event.target.value,
                                            })
                                        }
                                        pattern="(03|05|07|08|09)[0-9]{8}"
                                        required
                                    />
                                </label>

                                <button className="primary-button" disabled={busy}>
                                    {busy ? 'Đang lưu...' : 'Lưu thay đổi'}
                                </button>
                                </form>
                            )}
                        </div>
                    ) : tab === 'reviews' ? (
                        <Reviews onOpenProduct={onOpenProduct} />
                    ) : (
                        <form className="profile-password-card" onSubmit={savePassword}>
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
                                        onChange={event =>
                                            setPassword({
                                                ...password,
                                                old_password: event.target.value,
                                            })
                                        }
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="password-toggle"
                                        onClick={() => setShowOldPassword(value => !value)}
                                    >
                                        <i
                                            className={
                                                showOldPassword
                                                    ? 'fa-solid fa-eye-slash'
                                                    : 'fa-solid fa-eye'
                                            }
                                        />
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
                                        onChange={event =>
                                            setPassword({
                                                ...password,
                                                new_password: event.target.value,
                                            })
                                        }
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="password-toggle"
                                        onClick={() => setShowNewPassword(value => !value)}
                                    >
                                        <i
                                            className={
                                                showNewPassword
                                                    ? 'fa-solid fa-eye-slash'
                                                    : 'fa-solid fa-eye'
                                            }
                                        />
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
