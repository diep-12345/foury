import { useState } from 'react'
import { useAuth } from '../../../hooks/useAuth.js'
import Input from '../../common/Input.jsx'
import Button from '../../common/Button.jsx'

export default function RegisterForm({ onRegistered }) {
    const { register } = useAuth()
    const [lastName, setLastName] = useState('')
    const [firstName, setFirstName] = useState('')
    const [email, setEmail] = useState('')
    const [phone, setPhone] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [avatarPreview, setAvatarPreview] = useState('')
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    function handleAvatarChange(event) {
        const file = event.target.files?.[0]
        if (!file) return

        // Chỉ xem trước tại chỗ — backend chưa có API nhận file ảnh đại diện
        // lúc đăng ký, nên ảnh này CHƯA được gửi lên máy chủ.
        setAvatarPreview(URL.createObjectURL(file))
    }

    async function handleSubmit(event) {
        event.preventDefault()
        setError('')
        setLoading(true)

        try {
            const fullName = `${lastName.trim()} ${firstName.trim()}`.trim()
            await register({ full_name: fullName, email, phone, password })
            setPassword('')
            onRegistered('Đăng ký thành công. Vui lòng kiểm tra email để xác nhận tài khoản.')
        } catch (err) {
            setError(err.message || 'Đăng ký thất bại')
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-row">
                <Input label="Họ" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                <Input label="Tên" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            </div>

            <Input
                label="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
            />

            <div>
                <Input
                    label="Số điện thoại"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    pattern="(03|05|07|08|09)[0-9]{8}"
                    required
                    autoComplete="tel"
                />
                <p className="field-hint">Dùng để đăng nhập và nhận hàng, không được trùng khi đăng ký.</p>
            </div>

            <div className="avatar-picker">
                <div className="avatar-picker-preview">
                    {avatarPreview ? <img src={avatarPreview} alt="Ảnh đại diện" /> : <i className="fa-solid fa-user" />}
                </div>

               <div className="avatar-picker-info">
                    <label className="text-button avatar-picker-label">
                        Tải ảnh đại diện
                        <input
                            type="file"
                            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                             hidden
                             onChange={handleAvatarChange}
                        />
                    </label>
                    <span className="avatar-picker-hint">JPG hoặc PNG, tối đa 5MB</span>
                </div>
            </div>

            <label className="password-field">
                Mật khẩu
                <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={8}
                    required
                    autoComplete="new-password"
                />
                <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                    <i className={showPassword ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye'} />
                </button>
            </label>

            {error && <p className="form-error">{error}</p>}

            <Button type="submit" loading={loading} loadingText="Đang đăng ký..." className="full-button">
                Đăng ký
            </Button>
        </form>
    )
}