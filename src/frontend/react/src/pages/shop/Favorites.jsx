import { useFavorites } from '../../contexts/FavoritesContext.jsx'

const formatPrice = (price) =>
    new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
    }).format(Number(price) || 0)

export default function Favorites({ onSelectProduct }) {
    const { items, removeFavorite } = useFavorites()

    return (
        <main className="page-container">
            <div className="store-title">
                <p className="section-eyebrow">MY SOLEÁ</p>
                <h1>Sản phẩm yêu thích</h1>
                <p>Những sản phẩm bạn đã lưu lại để xem sau.</p>
            </div>

            {items.length === 0 ? (
                <div className="empty-state">
                    <h2>Chưa có sản phẩm yêu thích</h2>
                    <p>Bấm vào biểu tượng trái tim trên sản phẩm để lưu vào đây.</p>
                </div>
            ) : (
                <div className="product-grid">
                    {items.map((product) => {
                        const image =
                            product.images?.find((item) => item.is_primary)?.image_url ||
                            product.images?.[0]?.image_url ||
                            product.image_url ||
                            ''

                        const price = product.sale_price ?? product.base_price ?? product.price ?? 0

                        return (
                            <div className="product-card" key={product.product_id}>
                                <button
                                    type="button"
                                    className="product-card-link"
                                    onClick={() => onSelectProduct?.(product.product_id)}
                                >
                                    {image ? (
                                        <img src={image} alt={product.name} />
                                    ) : (
                                        <div className="product-card-placeholder">S</div>
                                    )}

                                    <strong>{product.name}</strong>
                                    <span>{formatPrice(price)}</span>
                                </button>

                                <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={() => removeFavorite(product.product_id)}
                                >
                                    Bỏ yêu thích
                                </button>
                            </div>
                        )
                    })}
                </div>
            )}
        </main>
    )
}
