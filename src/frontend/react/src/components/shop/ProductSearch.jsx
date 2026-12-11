
export default function ProductSearch({ value, onChange }) {
    return (
        <label className="search-field">
            <i
                className="fa-solid fa-magnifying-glass"
                aria-hidden="true"
            />
            <input
                type="search"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder="Tìm kiếm sản phẩm..."
                aria-label="Tìm kiếm sản phẩm"
            />
        </label>
    )
}
