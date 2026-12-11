import { resolveMediaUrl } from '../../services/apiClient.js'

// Thẻ hiển thị sản phẩm trong trang chủ và cửa hàng
export function formatPrice(value) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(value || 0))
}

export default function ProductCard({ product, onClick }) {
    const image = product.images?.find((item) => item.is_primary)?.image_url || product.images?.[0]?.image_url
    const hasSale = product.sale_price !== null && product.sale_price !== undefined && Number(product.sale_price) < Number(product.base_price)

    return (
        <button className="product-card" onClick={onClick}>
            <div className="product-image-wrap">
                {image ? <img src={resolveMediaUrl(image)} alt={product.name} loading="lazy" /> : <div className="image-placeholder"><i className="fa-solid fa-shirt" /></div>}
                {hasSale && <span className="product-badge">Ưu đãi</span>}
            </div>
            <div className="product-info">
                <h3>{product.name}</h3>
                <div className="product-prices">
                    <strong>{formatPrice(hasSale ? product.sale_price : product.base_price)}</strong>
                    {hasSale && <del>{formatPrice(product.base_price)}</del>}
                </div>
            </div>
        </button>
    )
}