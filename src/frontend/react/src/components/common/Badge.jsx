// Nhãn (badge) dùng chung: mặc định dùng lại bộ class "status-*" đã có trong
// styles/admin.css. Truyền className riêng (vd "product-badge") khi cần giữ
// nguyên một kiểu hiển thị đặc thù đã tồn tại từ trước.
const TONE_CLASS = {
    neutral: 'status-inactive',
    success: 'status-completed',
    warning: 'status-processing',
    danger: 'status-cancelled',
}

export default function Badge({ children, tone = 'neutral', className }) {
    if (className) {
        return <span className={className}>{children}</span>
    }

    const toneClass = TONE_CLASS[tone] || TONE_CLASS.neutral
    return <span className={`status-badge ${toneClass}`}>{children}</span>
}
