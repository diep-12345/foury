import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearRemoteCart,
} from '../services/cartService.js'

import { getAuthToken } from '../services/apiClient.js'
import { useAuth } from './AuthContext.jsx'

const CartContext = createContext(null)
const CART_KEY = 'solea-cart'

function readLocalCart() {
  try {
    const value = JSON.parse(localStorage.getItem(CART_KEY) || '[]')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function extractCart(response) {
  return response?.cart || response?.data?.cart || response?.data || response || {}
}

function extractItems(response) {
  const cart = extractCart(response)
  return cart.items || response?.items || response?.data?.items || []
}

function normalizeItem(item) {
  const product = item.product || item.variant?.product || {}
  const variant = item.variant || {}

  const itemId =
    item.cart_item_id ??
    item.item_id ??
    item.id

  const variantId =
    item.variant_id ??
    variant.variant_id ??
    variant.id ??
    null

  const productId =
    item.product_id ??
    product.product_id ??
    variant.product_id ??
    null

  const images = product.images || []

  const image =
    item.image ||
    item.image_url ||
    product.image_url ||
    images.find((image) => image.is_primary)?.image_url ||
    images[0]?.image_url ||
    ''

  return {
    ...item,
    key: itemId != null
      ? `cart-${itemId}`
      : `${productId}-${variantId ?? 'default'}`,
    cart_item_id: itemId,
    product_id: productId,
    variant_id: variantId,
    name: item.product_name || product.name || item.name || 'Sản phẩm',
    price: Number(
      item.unit_price ??
      item.price ??
      variant.price ??
      product.sale_price ??
      product.base_price ??
      0
    ),
    image,
    size: item.size || variant.size || '',
    color: item.color || variant.color || '',
    sku: item.sku || variant.sku || '',
    stock_quantity: Number(
      item.stock_quantity ??
      variant.stock_quantity ??
      99
    ),
    quantity: Number(item.quantity || 1),
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readLocalCart)
  const [loading, setLoading] = useState(false)
  const [syncError, setSyncError] = useState('')
  const [remoteTotal, setRemoteTotal] = useState(null)

  const { user } = useAuth()
  const isLoggedIn = Boolean(user)

  const refreshCart = useCallback(async () => {
    if (!getAuthToken()) {
      setItems(readLocalCart())
      setRemoteTotal(null)
      return
    }

    setLoading(true)
    setSyncError('')

    try {
      const response = await getCart()
      const cart = extractCart(response)
      const serverItems = extractItems(response)

      setItems(serverItems.map(normalizeItem))

      const subtotal =
        cart.subtotal ??
        response?.subtotal ??
        response?.data?.subtotal

      setRemoteTotal(
        subtotal != null ? Number(subtotal) : null
      )
    } catch (error) {
      setSyncError(error.message || 'Không thể tải giỏ hàng từ máy chủ.')
      throw error
    } finally {
      setLoading(false)
    }
  }, [])

  // Chạy lại mỗi khi đăng nhập / đăng xuất (trước đây chỉ chạy 1 lần lúc mở web
  // nên đăng nhập xong giỏ hàng vẫn là giỏ cũ cho tới khi F5)
  useEffect(() => {
    let active = true

    async function sync() {
      if (!user) {
        setRemoteTotal(null)
        setItems(readLocalCart())
        return
      }

      // Gộp giỏ của khách (localStorage) vào giỏ trên server rồi xóa giỏ local
      const guestItems = readLocalCart().filter((item) => item.variant_id)

      for (const item of guestItems) {
        try {
          await addCartItem(item.variant_id, item.quantity)
        } catch {
          // Bỏ qua món hết hàng / không còn bán, các món khác vẫn được gộp
        }
      }

      localStorage.removeItem(CART_KEY)

      if (active) {
        await refreshCart().catch(() => {})
      }
    }

    sync()

    return () => {
      active = false
    }
  }, [user?.user_id, refreshCart])

  useEffect(() => {
    if (!user && !getAuthToken()) {
      localStorage.setItem(CART_KEY, JSON.stringify(items))
    }
  }, [items, user])

  async function addItem(product, variant, quantity = 1) {
    const amount = Math.max(1, Number(quantity) || 1)

    if (getAuthToken()) {
      if (!variant?.variant_id) {
        const message = 'Vui lòng chọn biến thể sản phẩm trước khi thêm vào giỏ.'
        setSyncError(message)
        throw new Error(message)
      }

      setSyncError('')

      try {
        await addCartItem(variant.variant_id, amount)
        await refreshCart()
      } catch (error) {
        setSyncError(error.message || 'Không thể thêm sản phẩm vào giỏ.')
        throw error
      }

      return
    }

    const key = `${product.product_id}-${variant?.variant_id ?? 'default'}`

    setItems((current) => {
      const found = current.find((item) => item.key === key)

      if (found) {
        const nextQuantity = found.quantity + amount
        const maxStock = Number(found.stock_quantity) || 99

        return current.map((item) =>
          item.key === key
            ? {
                ...item,
                quantity: Math.min(nextQuantity, maxStock),
              }
            : item
        )
      }

      return [
        ...current,
        {
          key,
          product_id: product.product_id,
          name: product.name,
          price: Number(
            product.sale_price ??
            product.base_price ??
            product.price ??
            0
          ),
          image:
            product.images?.find((image) => image.is_primary)?.image_url ||
            product.images?.[0]?.image_url ||
            product.image_url ||
            '',
          variant_id: variant?.variant_id ?? null,
          size: variant?.size || '',
          color: variant?.color || '',
          sku: variant?.sku || '',
          stock_quantity: variant?.stock_quantity ?? 99,
          quantity: amount,
        },
      ]
    })
  }

  async function updateQuantity(key, quantity) {
    const amount = Math.max(1, Number(quantity) || 1)

    if (getAuthToken()) {
      const item = items.find((current) => current.key === key)

      if (!item?.cart_item_id) {
        throw new Error('Không tìm thấy sản phẩm trong giỏ hàng.')
      }

      setSyncError('')

      try {
        await updateCartItem(item.cart_item_id, amount)
        await refreshCart()
      } catch (error) {
        setSyncError(error.message || 'Không thể cập nhật số lượng.')
        throw error
      }

      return
    }

    setItems((current) =>
      current.map((item) => {
        if (item.key !== key) return item

        const maxStock = Number(item.stock_quantity) || 99

        return {
          ...item,
          quantity: Math.min(amount, maxStock),
        }
      })
    )
  }

  async function removeItem(key) {
    if (getAuthToken()) {
      const item = items.find((current) => current.key === key)

      if (!item?.cart_item_id) {
        throw new Error('Không tìm thấy sản phẩm trong giỏ hàng.')
      }

      setSyncError('')

      try {
        await removeCartItem(item.cart_item_id)
        await refreshCart()
      } catch (error) {
        setSyncError(error.message || 'Không thể xóa sản phẩm.')
        throw error
      }

      return
    }

    setItems((current) => current.filter((item) => item.key !== key))
  }

  async function clearCart() {
    if (getAuthToken()) {
      setSyncError('')

      try {
        await clearRemoteCart()
        setItems([])
        setRemoteTotal(0)
      } catch (error) {
        setSyncError(error.message || 'Không thể xóa giỏ hàng.')
        throw error
      }

      return
    }

    setItems([])
  }

  const total = remoteTotal != null
    ? remoteTotal
    : items.reduce(
        (sum, item) => sum + Number(item.price || 0) * item.quantity,
        0
      )

  const value = useMemo(() => ({
    items,
    loading,
    syncError,
    isSynced: isLoggedIn,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    total,
    subtotal: total,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    refreshCart,
  }), [items, loading, syncError, isLoggedIn, total])

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const context = useContext(CartContext)

  if (!context) {
    throw new Error('useCart phải được sử dụng bên trong CartProvider')
  }

  return context
}