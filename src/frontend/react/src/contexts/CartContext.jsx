import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getCart, addCartItem, updateCartItem, removeCartItem, clearRemoteCart } from '../services/cartService.js'
import { useAuth } from './AuthContext.jsx'

const CartContext = createContext(null)
const STORAGE_KEY = 'solea-guest-cart'

function readGuestCart() {
    try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); return Array.isArray(value) ? value : [] }
    catch { return [] }
}
function mapRemoteCart(cart) {
    return (cart?.items || []).map(item => ({
        id: item.cart_item_id, cart_item_id: item.cart_item_id,
        variant_id: item.variant_id, product_id: item.product_id,
        name: item.product_name, size: item.size, color: item.color,
        sku: item.sku, quantity: item.quantity, stock_quantity: item.stock_quantity,
        price: Number(item.unit_price), line_total: Number(item.line_total),
        image: item.image_url || '',
    }))
}
export function CartProvider({ children }) {
    const { isAuthenticated } = useAuth()
    const [items, setItems] = useState(readGuestCart)
    const [subtotal, setSubtotal] = useState(0)
    const [loading, setLoading] = useState(false)
    const refreshCart = useCallback(async () => {
        if (!isAuthenticated) return
        setLoading(true)
        try {
            const cart = await getCart()
            setItems(mapRemoteCart(cart))
            setSubtotal(Number(cart?.subtotal || 0))
        } finally { setLoading(false) }
    }, [isAuthenticated])
    useEffect(() => {
        let active = true
        async function sync() {
            if (!isAuthenticated) {
                setItems(readGuestCart())
                setSubtotal(0)
                return
            }
            setLoading(true)
            try {
                const guestItems = readGuestCart()
                let cart = await getCart()
                for (const item of guestItems) {
                    if (item.variant_id) cart = await addCartItem(item.variant_id, item.quantity)
                }
                localStorage.removeItem(STORAGE_KEY)
                if (active) {
                    setItems(mapRemoteCart(cart))
                    setSubtotal(Number(cart?.subtotal || 0))
                }
            } catch {
                if (active) {
                    try {
                        const cart = await getCart()
                        setItems(mapRemoteCart(cart))
                        setSubtotal(Number(cart?.subtotal || 0))
                    } catch { }
                }
            } finally {
                if (active) setLoading(false)
            }
        }
        sync()
        return () => { active = false }
    }, [isAuthenticated])
    useEffect(() => {
        if (!isAuthenticated) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
            setSubtotal(items.reduce((sum, item) => sum + Number(item.price || 0) * item.quantity, 0))
        }
    }, [items, isAuthenticated])
    const addItem = useCallback(async (product, variant, quantity = 1) => {
        if (!variant?.variant_id) throw new Error('Sản phẩm cần chọn phân loại hợp lệ trước khi thêm vào giỏ.')
        if (isAuthenticated) {
            const cart = await addCartItem(variant.variant_id, quantity)
            setItems(mapRemoteCart(cart)); setSubtotal(Number(cart?.subtotal || 0)); return
        }
        setItems(current => {
            const found = current.find(item => item.variant_id === variant.variant_id)
            if (found) return current.map(item => item.variant_id === variant.variant_id ? { ...item, quantity: item.quantity + quantity } : item)
            const image = product.images?.find(x => x.is_primary)?.image_url || product.images?.[0]?.image_url || ''
            return [...current, { id: variant.variant_id, variant_id: variant.variant_id, product_id: product.product_id, name: product.name, size: variant.size, color: variant.color, quantity, stock_quantity: variant.stock_quantity, price: Number(product.sale_price ?? product.base_price), image }]
        })
    }, [isAuthenticated])
    const changeQuantity = useCallback(async (itemId, quantity) => {
        if (quantity < 1) return
        if (isAuthenticated) {
            const cart = await updateCartItem(itemId, quantity)
            setItems(mapRemoteCart(cart)); setSubtotal(Number(cart?.subtotal || 0))
        } else setItems(current => current.map(item => item.id === itemId ? { ...item, quantity: Math.min(quantity, item.stock_quantity || quantity) } : item))
    }, [isAuthenticated])
    const removeItem = useCallback(async itemId => {
        if (isAuthenticated) {
            await removeCartItem(itemId)
            await refreshCart()
        } else setItems(current => current.filter(item => item.id !== itemId))
    }, [isAuthenticated, refreshCart])
    const clearCart = useCallback(async () => {
        if (isAuthenticated) await clearRemoteCart()
        setItems([]); setSubtotal(0); localStorage.removeItem(STORAGE_KEY)
    }, [isAuthenticated])
    const value = useMemo(() => ({
        items, subtotal: isAuthenticated ? subtotal : items.reduce((sum, item) => sum + Number(item.price || 0) * item.quantity, 0),
        totalItems: items.reduce((sum, item) => sum + item.quantity, 0), count: items.reduce((sum, item) => sum + item.quantity, 0), loading,
        addItem, changeQuantity, removeItem, clearCart, refreshCart,
        addToCart: addItem, updateQuantity: changeQuantity, removeFromCart: removeItem,
    }), [items, subtotal, isAuthenticated, loading, addItem, changeQuantity, removeItem, clearCart, refreshCart])
    return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
export function useCart() {
    const context = useContext(CartContext)
    if (!context) throw new Error('useCart phải được sử dụng bên trong CartProvider')
    return context
}
