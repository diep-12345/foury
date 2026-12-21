import Header from './Header'
import Footer from './Footer'

export default function ShopLayout({
    page,
    onNavigate,
    onOpenAuth,
    onOpenCart,
    children
}) {
    return (
        <div className="shop-layout">
            <Header
                page={page}
                onNavigate={onNavigate}
                onOpenAuth={onOpenAuth}
                onOpenCart={onOpenCart}
            />

            <div className="shop-layout-content">
                {children}
            </div>

            <Footer onNavigate={onNavigate} />
        </div>
    )
}