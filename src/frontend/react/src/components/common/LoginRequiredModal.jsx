
import '../../styles/LoginRequiredModal.css'

function PeachBlossom({ className = '' }) {
    return (
        <svg
            className={`login-peach-blossom ${className}`}
            viewBox="0 0 120 100"
            fill="none"
            aria-hidden="true"
        >
            <path
                d="M8 48C30 38 45 27 65 8M8 48C32 49 53 57 78 82M8 48C25 65 37 78 43 96"
                stroke="#DFA6B4"
                strokeWidth="2"
                strokeLinecap="round"
            />
            <path
                d="M23 38C9 28 7 15 18 9C31 13 34 25 23 38Z"
                fill="#F3C8D2"
            />
            <path
                d="M45 25C39 9 45 1 57 3C65 14 58 24 45 25Z"
                fill="#EFBBC9"
            />
            <path
                d="M63 17C62 4 73 -2 83 5C84 17 75 22 63 17Z"
                fill="#F5D4DC"
            />
            <path
                d="M45 53C29 43 17 47 18 60C29 69 40 64 45 53Z"
                fill="#F1C1CD"
            />
            <path
                d="M76 75C65 61 68 49 80 47C93 55 89 68 76 75Z"
                fill="#F4D1D9"
            />
            <path
                d="M91 89C78 77 81 65 94 64C105 73 103 85 91 89Z"
                fill="#EFBBC9"
            />
            <circle cx="8" cy="48" r="4" fill="#D88FA4" />
        </svg>
    )
}

export default function LoginRequiredModal({
    isOpen,
    onClose,
    onLogin,
    title = 'Vui lòng đăng nhập',
    message = 'Bạn cần đăng nhập để tìm kiếm và trải nghiệm đầy đủ các tính năng trên Blog.'
}) {
    if (!isOpen) return null

    return (
        <div
            className="login-required-overlay"
            onMouseDown={event => {
                if (event.target === event.currentTarget) onClose?.()
            }}
        >
            <section
                className="login-required-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="login-required-title"
            >
                <PeachBlossom className="peach-top-left" />
                <PeachBlossom className="peach-bottom-right" />

                <button
                    type="button"
                    className="login-required-close"
                    onClick={onClose}
                    aria-label="Đóng"
                >
                    ×
                </button>

                <div className="login-required-icon">
                    <svg
                        viewBox="0 0 24 24"
                        width="27"
                        height="27"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <rect x="4" y="10" width="16" height="11" rx="2" />
                        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                        <circle cx="12" cy="15.5" r="1" />
                    </svg>
                </div>

                <h2 id="login-required-title">{title}</h2>

                <p>{message}</p>

                <div className="login-required-actions">
                    <button
                        type="button"
                        className="login-required-cancel"
                        onClick={onClose}
                    >
                        Hủy
                    </button>

                    <button
                        type="button"
                        className="login-required-submit"
                        onClick={onLogin}
                    >
                        Đăng nhập
                    </button>
                </div>
            </section>
        </div>
    )
}
