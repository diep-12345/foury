// Ô nhập dùng chung: gộp label + input + thông báo lỗi.
// Khi đặt trong các khối đã có CSS riêng (.auth-modal, .checkout-form, ...) sẽ tự
// thừa hưởng style input/label sẵn có; class "form-field" là phần dự phòng cho
// những nơi chưa có style bọc ngoài.
export default function Input({ label, error, className = '', ...props }) {
    return (
        <label className={['form-field', className].filter(Boolean).join(' ')}>
            {label}
            <input {...props} />
            {error && <p className="form-error">{error}</p>}
        </label>
    )
}
