import { useEffect, useRef, useState } from 'react'
import { Camera, CheckCircle2, Eye, EyeOff, Lock, ShieldCheck, UserCheck } from 'lucide-react'
import {
  updateAdminMyAvatar,
  changeAdminMyPassword,
  fetchMyAdminProfile,
} from '../../services/admin/adminService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'

export default function AdminSettings({ currentUser = null, onUserUpdated = null }) {
  const [profile, setProfile] = useState(currentUser)
  const [loadingProfile, setLoadingProfile] = useState(!currentUser?.full_name || !currentUser?.phone)

  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const fileInputRef = useRef(null)

  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)

  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (currentUser) {
      setProfile((prev) => ({ ...(prev || {}), ...currentUser }))
    }
  }, [currentUser])

  useEffect(() => {
    let active = true
    if (currentUser?.full_name && currentUser?.phone && currentUser?.avatar_url !== undefined) {
      setLoadingProfile(false)
      return
    }

    setLoadingProfile(true)
    fetchMyAdminProfile()
      .then((data) => {
        if (!active || !data) return
        setProfile(data)
        onUserUpdated?.(data)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingProfile(false)
      })

    return () => {
      active = false
    }
  }, [currentUser?.full_name, currentUser?.phone, currentUser?.avatar_url, onUserUpdated])

  async function handleAvatarChange(e) {
    const file = e.target.files?.[0]
    if (!file) return

    setError('')
    setNotice('')
    setUploadingAvatar(true)
    try {
      const updatedUser = await updateAdminMyAvatar(file, profile)
      const nextProfile = updatedUser?.user ?? updatedUser
      setProfile((prev) => ({ ...(prev || {}), ...(nextProfile || {}) }))
      onUserUpdated?.(nextProfile)
      setNotice('Đã cập nhật ảnh đại diện thành công.')
    } catch (err) {
      setError(err?.message || 'Không thể cập nhật ảnh đại diện.')
    } finally {
      setUploadingAvatar(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault()
    setError('')
    setNotice('')

    if (newPassword.length < 6) {
      setError('Mật khẩu mới phải có ít nhất 6 ký tự.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Xác nhận mật khẩu mới không khớp.')
      return
    }
    if (oldPassword === newPassword) {
      setError('Mật khẩu mới không được trùng mật khẩu hiện tại.')
      return
    }

    setSavingPassword(true)
    try {
      await changeAdminMyPassword({
        old_password: oldPassword,
        new_password: newPassword,
      })
      setOldPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setNotice('Đã đổi mật khẩu thành công.')
    } catch (err) {
      setError(err?.message || 'Đổi mật khẩu thất bại.')
    } finally {
      setSavingPassword(false)
    }
  }

  const displayName = profile?.full_name || 'Administrator'
  const avatarSrc = profile?.avatar_url ? resolveMediaUrl(profile.avatar_url) : ''

  return (
    <section className="admin-page admin-settings-shell">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">HỆ THỐNG</p>
          <h1>Cài đặt <span>tài khoản</span></h1>
          <p className="admin-subtitle">
            Cập nhật ảnh đại diện và đổi mật khẩu cho tài khoản quản trị viên.
          </p>
        </div>
      </div>

      {error && (
        <div className="admin-alert error">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}>×</button>
        </div>
      )}

      {notice && (
        <div className="admin-alert success">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')}>×</button>
        </div>
      )}

      <div className="admin-settings-grid">
        <article className="admin-settings-card">
          <div className="admin-settings-head">
            <div>
              <h3><UserCheck size={18} /> Ảnh đại diện</h3>
              <p>Tải ảnh JPEG/PNG lên thư mục avatars và lưu vào hồ sơ.</p>
            </div>
            <span className="admin-settings-badge">Admin</span>
          </div>

          <div className="admin-avatar-box">
            <div className="admin-avatar-ring">
              <div className="admin-avatar-inner">
                {avatarSrc ? (
                  <img key={avatarSrc} src={avatarSrc} alt={displayName} />
                ) : (
                  displayName.charAt(0).toUpperCase()
                )}
              </div>
            </div>

            <div className="admin-avatar-meta">
              <div className="admin-avatar-name">{displayName}</div>
              <div className="admin-avatar-sub">
                {profile?.phone || 'Chưa cập nhật số điện thoại'}
                {profile?.email ? ` · ${profile.email}` : ''}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                style={{ display: 'none' }}
                onChange={handleAvatarChange}
              />
              <button
                type="button"
                className="admin-outline-button"
                disabled={uploadingAvatar || loadingProfile}
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera size={15} />
                {uploadingAvatar ? 'Đang tải ảnh lên...' : 'Chọn ảnh mới'}
              </button>
            </div>
          </div>
        </article>

        <article className="admin-settings-card">
          <div className="admin-settings-head">
            <div>
              <h3><Lock size={18} /> Đổi mật khẩu</h3>
              <p>Xác nhận mật khẩu hiện tại trước khi thiết lập mật khẩu mới.</p>
            </div>
            <span className="admin-settings-badge">
              <ShieldCheck size={13} /> Bảo mật
            </span>
          </div>

          <form className="admin-password-form" onSubmit={handlePasswordSubmit}>
            <div className="admin-field">
              <label htmlFor="admin-old-password">
                Mật khẩu hiện tại<span className="req">*</span>
              </label>
              <div className="admin-input-wrap">
                <input
                  id="admin-old-password"
                  type={showPasswords ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Nhập mật khẩu đang dùng"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="admin-eye-btn"
                  aria-label="Hiện hoặc ẩn mật khẩu"
                  onClick={() => setShowPasswords((v) => !v)}
                >
                  {showPasswords ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="admin-password-row">
              <div className="admin-field">
                <label htmlFor="admin-new-password">
                  Mật khẩu mới<span className="req">*</span>
                </label>
                <div className="admin-input-wrap">
                  <input
                    id="admin-new-password"
                    type={showPasswords ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Tối thiểu 6 ký tự"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
              </div>

              <div className="admin-field">
                <label htmlFor="admin-confirm-password">
                  Xác nhận mật khẩu mới<span className="req">*</span>
                </label>
                <div className="admin-input-wrap">
                  <input
                    id="admin-confirm-password"
                    type={showPasswords ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu mới"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="admin-settings-actions">
              <span className="admin-settings-hint">
                Không trùng mật khẩu cũ · Tối thiểu 6 ký tự
              </span>
              <button
                type="submit"
                className="admin-primary-button"
                disabled={savingPassword}
              >
                <CheckCircle2 size={16} />
                {savingPassword ? 'Đang cập nhật...' : 'Lưu mật khẩu mới'}
              </button>
            </div>
          </form>
        </article>
      </div>
    </section>
  )
}
