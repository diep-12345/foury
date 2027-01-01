// quản lý trạng thái giỏ hàng và các hành động liên quan đến giỏ hàng trên toàn bộ frontend Foury.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getCart, addCartItem, updateCartItem, removeCartItem, clearRemoteCart } from '../services/cartService.js'
import { getProductDetail } from '../services/productService.js'
import { useAuth } from './AuthContext.jsx'

const CartContext = createContext(null)
const STORAGE_KEY = 'foury-guest-cart'

function mapRemoteCart(cart) {
    return (cart?.items || []).map(item => ({
        id: item.cart_item_id,
        cart_item_id: item.cart_item_id,
        variant_id: item.variant_id,
        product_id: item.product_id,
        name: item.product_name,
        size: item.size,
        color: item.color,
        sku: item.sku,
        quantity: item.quantity,
        stock_quantity: item.stock_quantity,
        price: Number(item.unit_price),
        line_total: Number(item.line_total),
        image: item.image_url || item.primary_image_url || item.product_image || item.thumbnail_url || '',
    }))
}

const productImageCache = new Map()

function extractProductDetail(response) {
    return response?.product ?? response?.data?.product ?? response?.data ?? response
}

function pickProductImage(product, color) {
    const images = Array.isArray(product?.images) ? product.images : []
    const variantColor = String(color || '').trim().toLowerCase()

    if (variantColor) {
        const colorImage = images.find(image =>
            String(image?.color || '').trim().toLowerCase() === variantColor
        )
        if (colorImage?.image_url) return colorImage.image_url
    }

    return images.find(image => image?.is_primary)?.image_url
        || images[0]?.image_url
        || product?.image_url
        || ''
}

async function hydrateCartImages(cart) {
    const items = mapRemoteCart(cart)
    const missingItems = items.filter(item => !item.image && item.product_id)
    const productIds = [...new Set(missingItems.map(item => item.product_id))]

    await Promise.all(productIds.map(async productId => {
        if (productImageCache.has(productId)) return

        try {
            const response = await getProductDetail(productId)
            productImageCache.set(productId, extractProductDetail(response))
        } catch {
            productImageCache.set(productId, null)
        }
    }))

    return items.map(item => {
        if (item.image) return item
        const product = productImageCache.get(item.product_id)
        return {
            ...item,
            image: pickProductImage(product, item.color),
        }
    })
}

export function CartProvider({ children }) {
    const { isAuthenticated } = useAuth()
    const [items, setItems] = useState([])
    const [subtotal, setSubtotal] = useState(0)
    const [loading, setLoading] = useState(false)

    const applyRemoteCart = useCallback(async (cart, firstVariantId = null) => {
        const nextItems = await hydrateCartImages(cart)

        if (firstVariantId !== null) {
            nextItems.sort((a, b) => {
                if (Number(a.variant_id) === Number(firstVariantId)) return -1
                if (Number(b.variant_id) === Number(firstVariantId)) return 1
                return 0
            })
        }

        setItems(nextItems)
        setSubtotal(Number(cart?.subtotal || 0))
    }, [])

    const refreshCart = useCallback(async () => {
        if (!isAuthenticated) return
        setLoading(true)
        try {
            const cart = await getCart()
            await applyRemoteCart(cart)
        } finally {
            setLoading(false)
        }
    }, [isAuthenticated, applyRemoteCart])

    useEffect(() => {
        let active = true

        async function sync() {
            if (!isAuthenticated) {
                setItems([])
                setSubtotal(0)
                localStorage.removeItem(STORAGE_KEY)
                return
            }

            setLoading(true)

            try {
                localStorage.removeItem(STORAGE_KEY)
                const cart = await getCart()

                if (active) {
                    await applyRemoteCart(cart)
                }
            } catch {
                if (active) {
                    setItems([])
                    setSubtotal(0)
                }
            } finally {
                if (active) setLoading(false)
            }
        }

        sync()

        return () => {
            active = false
        }
    }, [isAuthenticated, applyRemoteCart])

    const addItem = useCallback(async (product, variant, quantity = 1) => {
        if (!isAuthenticated) {
            throw new Error('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.')
        }

        if (!variant?.variant_id) {
            throw new Error('Sản phẩm cần chọn phân loại hợp lệ trước khi thêm vào giỏ.')
        }

        const cart = await addCartItem(variant.variant_id, quantity)
        await applyRemoteCart(cart, variant.variant_id)
    }, [isAuthenticated, applyRemoteCart])

    const changeQuantity = useCallback(async (itemId, quantity) => {
        if (!isAuthenticated) {
            throw new Error('Vui lòng đăng nhập để cập nhật giỏ hàng.')
        }

        if (quantity < 1) return

        const cart = await updateCartItem(itemId, quantity)
        await applyRemoteCart(cart)
    }, [isAuthenticated, applyRemoteCart])

    const removeItem = useCallback(async itemId => {
        if (!isAuthenticated) return

        await removeCartItem(itemId)
        await refreshCart()
    }, [isAuthenticated, refreshCart])

    const clearCart = useCallback(async () => {
        if (isAuthenticated) await clearRemoteCart()

        setItems([])
        setSubtotal(0)
        localStorage.removeItem(STORAGE_KEY)
    }, [isAuthenticated])

    const value = useMemo(() => ({
        items,
        subtotal,
        totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
        count: items.reduce((sum, item) => sum + item.quantity, 0),
        loading,
        addItem,
        changeQuantity,
        removeItem,
        clearCart,
        refreshCart,
        addToCart: addItem,
        updateQuantity: changeQuantity,
        removeFromCart: removeItem,
    }), [items, subtotal, loading, addItem, changeQuantity, removeItem, clearCart, refreshCart])

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
    const context = useContext(CartContext)

    if (!context) {
        throw new Error('useCart phải được sử dụng bên trong CartProvider')
    }

    return context
}
