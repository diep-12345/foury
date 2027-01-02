// Trạng thái đang tải dùng chung: spinner nhỏ + chữ mô tả (có thể tuỳ biến).
export default function Loading({ text = 'Đang tải...', inline = false }) {
    return (
        <div className={inline ? 'loading-inline' : 'loading-text'}>
            <span className="loading-spinner" aria-hidden="true" />
            {text}
        </div>
    )
}
