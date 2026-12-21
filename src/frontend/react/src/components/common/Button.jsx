// Nút dùng chung cho toàn bộ frontend Foury.
// variant ánh xạ sang các class đã có sẵn trong styles/shop.css để không phá giao diện cũ.
const VARIANT_CLASS = {
    primary: 'primary-button',
    secondary: 'secondary-button',
    text: 'text-button',
}

export default function Button({
    children,
    variant = 'primary',
    loading = false,
    loadingText,
    disabled = false,
    type = 'button',
    className = '',
    ...props
}) {
    const variantClass = VARIANT_CLASS[variant] || VARIANT_CLASS.primary

    return (
        <button
            type={type}
            disabled={disabled || loading}
            className={[variantClass, className].filter(Boolean).join(' ')}
            {...props}
        >
            {loading ? (loadingText || 'Đang xử lý...') : children}
        </button>
    )
}
