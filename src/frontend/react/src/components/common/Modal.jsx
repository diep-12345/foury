// Khung modal dùng chung: xử lý backdrop, đóng khi click ra ngoài và nút đóng.
// panelClassName cho phép nơi gọi tái sử dụng style sẵn có (vd "auth-modal").
export default function Modal({ open, onClose, children, panelClassName = '' }) {
    if (!open) return null

    return (
        <div className="modal-backdrop" onMouseDown={onClose}>
            <div
                className={panelClassName}
                onMouseDown={(e) => e.stopPropagation()}
            >
                {onClose && (
                    <button
                        type="button"
                        className="modal-close"
                        onClick={onClose}
                        aria-label="Đóng"
                    >
                        ✕
                    </button>
                )}

                {children}
            </div>
        </div>
    )
}
