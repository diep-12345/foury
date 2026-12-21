// Khung drawer (ngăn kéo) dùng chung, trượt ra từ cạnh phải màn hình.
// panelClassName cho phép nơi gọi tái dùng style sẵn có (vd "cart-drawer").
export default function Drawer({ isOpen, onClose, title, children, panelClassName = '' }) {
    if (!isOpen) return null

    return (
        <div className="drawer-backdrop" onMouseDown={onClose}>
            <aside
                className={panelClassName}
                onMouseDown={(e) => e.stopPropagation()}
            >
                {title && (
                    <header className="drawer-heading">
                        <h2>{title}</h2>
                        <button type="button" onClick={onClose} aria-label="Đóng">
                            ×
                        </button>
                    </header>
                )}

                {children}
            </aside>
        </div>
    )
}
