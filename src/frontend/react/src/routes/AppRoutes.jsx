
import { useState } from 'react'
import { useCart } from '../contexts/CartContext.jsx'
import { useAuth } from '../hooks/useAuth.js'
import ProtectedRoute from '../components/common/ProtectedRoute.jsx'
import ResetPasswordForm from '../components/shop/auth/ResetPasswordForm.jsx'
import Home from '../pages/shop/Home.jsx'
import Store from '../pages/shop/Products.jsx'
import ProductDetail from '../pages/shop/ProductDetail.jsx'
import Profile from '../pages/shop/Profile.jsx'
import Blogs from '../pages/shop/Blogs.jsx'
import BlogDetail from '../pages/shop/BlogDetail.jsx'
import Checkout from '../pages/shop/Checkout.jsx'
import Addresses from '../pages/shop/Addresses.jsx'
import Orders from '../pages/shop/Orders.jsx'
import OrderDetail from '../pages/shop/OrderDetail.jsx'
import Returns from '../pages/shop/Returns.jsx'
import ReturnRequest from '../pages/shop/ReturnRequest.jsx'
import Favorites from '../pages/shop/Favorites.jsx'
import NotFound from '../pages/shop/NotFound.jsx'
import Cart from '../pages/shop/Cart.jsx'
import AdminRoutes from './AdminRoutes.jsx'

export default function AppRoutes({
    page,
    resetToken,
    productId,
    reviewOrderItemId,
    blogId,
    orderId,
    storeFilters,
    navigate,
    openProduct,
    openBlog,
    backToBlogs,
    openOrder,
    onOpenAuth,
    onOpenCart,
    onOpenCheckout,
    onBackToCart,
}) {
    const { user, isAdmin } = useAuth()
    const { addToCart } = useCart()
    const [checkoutItems, setCheckoutItems] = useState(null)
    const [checkoutVoucherId, setCheckoutVoucherId] = useState(null)
    const [checkoutSource, setCheckoutSource] = useState('cart')
    const [returnOrderId, setReturnOrderId] = useState(null)

    async function handleBuyAgain(items = []) {
        const validItems = items.filter(item => item.variant_id || item.product_variant_id)
        if (!validItems.length) {
            window.alert('Đơn hàng không có thông tin phân loại sản phẩm để mua lại.')
            return
        }
        try {
            for (const item of validItems) {
                await addToCart(
                    { product_id: item.product_id || item.product?.product_id },
                    { variant_id: item.variant_id || item.product_variant_id },
                    Number(item.quantity) || 1
                )
            }
            onOpenCart?.()
        } catch (error) {
            window.alert(error?.message || 'Không thể thêm sản phẩm vào giỏ hàng.')
        }
    }

    function handleOpenCheckout(selectedItems = null, voucherId = null, source = 'cart') {
        if (Array.isArray(selectedItems)) {
            if (selectedItems.length === 0) return
            setCheckoutItems(selectedItems)
            setCheckoutVoucherId(voucherId || null)
            setCheckoutSource(source)
        } else {
            setCheckoutItems(null)
            setCheckoutVoucherId(null)
            setCheckoutSource('cart')
        }

        onOpenCheckout?.(selectedItems)
    }
    if ((page === 'cart' || page === 'checkout') && isAdmin) {
        return (
            <main className="page-container">
                <div className="empty-state">
                    <h2>Tài khoản quản trị không dùng chức năng mua hàng</h2>
                    <button
                        className="primary-button"
                        onClick={() => navigate('admin')}
                    >
                        Về trang quản trị
                    </button>
                </div>
            </main>
        )
    }

    if (page === 'reset-password') {
        return (
            <ResetPasswordForm
                token={resetToken}
                onCompleted={() => {
                    window.history.replaceState(null, '', '/')
                    navigate('home')
                }}
            />
        )
    }

    if (page === 'cart') {
        return (
            <Cart
                onBack={() => navigate('store')}
                onCheckout={handleOpenCheckout}
                onOpenAuth={onOpenAuth}
            />
        )
    }

    if (page === 'home') {
        return (
            <Home
                onSelectProduct={openProduct}
                onNavigate={navigate}
            />
        )
    }

    if (page === 'store') {
        return (
            <Store
                key={JSON.stringify(storeFilters)}
                initialFilters={storeFilters}
                onSelectProduct={openProduct}
                onOpenAuth={onOpenAuth}
            />
        )
    }

    if (page === 'detail' && productId) {
        return (
            <ProductDetail
                productId={productId}
                reviewOrderItemId={reviewOrderItemId}
                onBack={() => navigate('store')}
                onOpenCart={onOpenCart}
                onBuyNow={items => handleOpenCheckout(items, null, 'direct')}
            />
        )
    }

    if (page === 'profile') {
        return (
            <ProtectedRoute
                allowed={Boolean(user)}
                fallback={
                    <main className="page-container">
                        <div className="empty-state">
                            <h2>Bạn chưa đăng nhập</h2>
                            <p>Đăng nhập để xem thông tin tài khoản.</p>
                            <button
                                className="primary-button"
                                onClick={onOpenAuth}
                            >
                                Đăng nhập
                            </button>
                        </div>
                    </main>
                }
            >
                <Profile onNavigate={navigate} onOpenProduct={openProduct} />
            </ProtectedRoute>
        )
    }

    if (page === 'addresses') {
        return (
            <Addresses
                onBack={() => navigate('profile')}
                onOpenAuth={onOpenAuth}
            />
        )
    }

    if (page === 'orders') {
        return (
            <Orders
                onBack={() => navigate('profile')}
                onOpenOrder={openOrder}
                onOpenProduct={openProduct}
                onRequestReturn={(id) => { setReturnOrderId(id); navigate('return-request') }}
                onBuyAgain={handleBuyAgain}
            />
        )
    }

    if (page === 'order-detail' && orderId) {
        return (
            <OrderDetail
                orderId={orderId}
                onBack={() => navigate('orders')}
                onOpenProduct={openProduct}
                onRequestReturn={() => { setReturnOrderId(orderId); navigate('return-request') }}
                onBuyAgain={handleBuyAgain}
            />
        )
    }

    if (page === 'returns') {
        return (
            <Returns
                onBack={() => navigate('profile')}
                onCreateNew={() => navigate('return-request')}
            />
        )
    }

    if (page === 'return-request') {
        return (
            <ReturnRequest
                initialOrderId={returnOrderId}
                onBack={() => navigate('returns')}
                onSubmitted={() => navigate('returns')}
            />
        )
    }

    if (page === 'favorites') {
        return (
            <Favorites
                onSelectProduct={openProduct}
            />
        )
    }

    if (page === 'reviews') {
        return (
            <ProtectedRoute
                allowed={Boolean(user)}
                fallback={
                    <main className="page-container">
                        <div className="empty-state">
                            <h2>Bạn chưa đăng nhập</h2>
                            <p>Đăng nhập để xem đánh giá của bạn.</p>
                            <button
                                className="primary-button"
                                onClick={onOpenAuth}
                            >
                                Đăng nhập
                            </button>
                        </div>
                    </main>
                }
            >
                <Profile onNavigate={navigate} onOpenProduct={openProduct} initialTab="reviews" />
            </ProtectedRoute>
        )
    }

    if (page === 'admin') {
        return (
            <ProtectedRoute
                allowed={isAdmin}
                fallback={
                    <main className="page-container">
                        <div className="empty-state">
                            <h2>Bạn không có quyền truy cập</h2>
                            <button
                                className="secondary-button"
                                onClick={() => navigate('home')}
                            >
                                Về trang chủ
                            </button>
                        </div>
                    </main>
                }
            >
                <AdminRoutes />
            </ProtectedRoute>
        )
    }

    if (page === 'blog-detail' && blogId) {
        return (
            <BlogDetail
                blogId={blogId}
                onBack={backToBlogs}
                onOpenBlog={openBlog}
            />
        )
    }

    if (page === 'blog') {
        return (
            <Blogs
                onOpenBlog={openBlog}
                onOpenAuth={onOpenAuth}
            />
        )
    }

    if (page === 'checkout') {
        return (
            <Checkout
                selectedItems={checkoutItems}
                selectedVoucherId={checkoutVoucherId}
                onBack={() => checkoutSource === 'direct' ? navigate('detail') : onBackToCart()}
                onOpenAuth={onOpenAuth}
                onOpenAddresses={() => navigate('addresses')}
            />
        )
    }

    return <NotFound />
}
