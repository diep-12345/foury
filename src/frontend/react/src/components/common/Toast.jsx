
import { useEffect } from 'react'

// Thông báo nổi dùng chung
export default function Toast({ message, onDismiss }) {
    useEffect(() => {
        if (!message) return

        const timer = setTimeout(() => {
            onDismiss?.()
        }, 3000)

        return () => clearTimeout(timer)
    }, [message, onDismiss])

    if (!message) return null

    return (
        <div className="global-notice">
            <span>{message}</span>

            {onDismiss && (
                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label="Đóng thông báo"
                >
                    <i className="fa-solid fa-xmark" />
                </button>
            )}
        </div>
    )
}
