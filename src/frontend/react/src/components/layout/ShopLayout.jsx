import Header from './Header'
import Footer from './Footer'

export default function ShopLayout({ page, onNavigate, onOpenAuth, onOpenCart, children }) {
    return (
        <>
            <Header page={page} onNavigate={onNavigate} onOpenAuth={onOpenAuth} onOpenCart={onOpenCart} />
            {children}
            <Footer onNavigate={onNavigate} />
        </>
    )
}
