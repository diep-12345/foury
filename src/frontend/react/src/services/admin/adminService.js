import { get, post, put, patch, remove, upload } from '../apiClient.js'

const toList = (res) => (Array.isArray(res) ? res : res?.items ?? [])
const notSupported = (msg) => Promise.reject(new Error(msg))

// ==========================================
// 1. UPLOAD ẢNH DÙNG CHUNG
// ==========================================
export const uploadAdminImage = (folder, file) => {
  const formData = new FormData()
  formData.append('file', file)
  return upload(`/api/upload/image?folder=${encodeURIComponent(folder)}`, formData)
}

// ==========================================
// 2. DASHBOARD & LOGS
// ==========================================
export const fetchAdminDashboard = (params = {}) =>
  get('/api/admin/dashboard', {
    ...(params.from ? { from: params.from } : {}),
    ...(params.to ? { to: params.to } : {}),
  })

export const fetchAdminLogs = (params = {}) =>
  get('/api/admin/logs', {
    page: params.page || 1,
    limit: params.limit || 20,
    ...(params.actor_id ? { actor_id: params.actor_id } : {}),
    ...(params.action ? { action: params.action } : {}),
    ...(params.from ? { from: params.from } : {}),
    ...(params.to ? { to: params.to } : {}),
  })

// ==========================================
// 3. SẢN PHẨM (PRODUCTS)
// ==========================================
export async function fetchAdminProducts(params = {}) {
  const res = await get('/api/products', {
    page: params.page || 1,
    limit: Math.min(Number(params.limit || 20), 100),
    sort: params.sort || 'newest',
    ...(params.keyword ? { keyword: params.keyword } : {}),
    ...(params.category_id ? { category_id: params.category_id } : {}),
  })

  let items = toList(res).map((p) => ({
    ...p,
    product_name: p.product_name ?? p.name ?? '',
  }))

  // Lọc trạng thái tại client nếu backend chỉ trả danh sách chung
  if (params.status && params.status !== 'all') {
    items = items.filter((p) => p.status === params.status)
  }

  return {
    items,
    total: Number(res?.total ?? items.length),
    page: Number(res?.page ?? params.page ?? 1),
    limit: Number(res?.limit ?? params.limit ?? 20),
  }
}

export const createAdminProduct = (payload) =>
  post('/api/products', {
    name: payload.product_name ?? payload.name,
    category_id: Number(payload.category_id),
    base_price: Number(payload.base_price),
    sale_price:
      payload.sale_price === '' || payload.sale_price == null
        ? null
        : Number(payload.sale_price),
    description: payload.description ?? null,
    variants: payload.variants ?? [],
    images: payload.images ?? [],
  })

export const updateAdminProduct = (id, payload) =>
  patch(`/api/products/${id}`, {
    ...(payload.product_name !== undefined || payload.name !== undefined
      ? { name: payload.product_name ?? payload.name }
      : {}),
    ...(payload.category_id !== undefined ? { category_id: Number(payload.category_id) } : {}),
    ...(payload.base_price !== undefined ? { base_price: Number(payload.base_price) } : {}),
    ...(payload.sale_price !== undefined
      ? {
          sale_price:
            payload.sale_price === '' || payload.sale_price == null
              ? null
              : Number(payload.sale_price),
        }
      : {}),
    ...(payload.description !== undefined ? { description: payload.description } : {}),
    ...(payload.status !== undefined ? { status: payload.status } : {}),
  })

export const updateAdminProductStatus = (id, status) =>
  patch(`/api/products/${id}`, { status })

export const deleteAdminProduct = (id) => remove(`/api/products/${id}`)
export const hideAdminProduct = (id) => remove(`/api/products/${id}`)

export const createAdminVariant = (id, payload) =>
  post(`/api/products/${id}/variants`, {
    size: payload.size,
    color: payload.color,
    sku: payload.sku,
    stock_quantity: Number(payload.stock_quantity ?? 0),
  })

export const addAdminProductImage = (id, payload) =>
  post(`/api/products/${id}/images`, payload)

// ==========================================
// 4. DANH MỤC (CATEGORIES)
// ==========================================
export const fetchAdminCategories = (params = {}) =>
  get('/api/categories', { active: params.active ?? true })

export const createAdminCategory = () =>
  notSupported('Backend hiện chưa mở API POST /api/categories cho Admin.')
export const updateAdminCategory = () =>
  notSupported('Backend hiện chưa mở API PATCH /api/categories cho Admin.')
export const deleteAdminCategory = () =>
  notSupported('Backend hiện chưa mở API DELETE /api/categories cho Admin.')

// ==========================================
// 5. NGƯỜI DÙNG & HẠNG THÀNH VIÊN (USERS)
// ==========================================
export const fetchAdminUsers = (params = {}) =>
  get('/api/admin/users', {
    skip: Math.max(0, Number(params.skip ?? 0)),
    limit: Math.min(Math.max(1, Number(params.limit ?? 100)), 100),
  })

export async function fetchAdminUsersManage(params = {}) {
  const BATCH = 100
  const MAX_PAGES = 100 // tối đa 10.000 bản ghi
  const rawAll = []

  for (let i = 0; i < MAX_PAGES; i++) {
    const res = await get('/api/admin/users', { skip: i * BATCH, limit: BATCH })
    const chunk = toList(res)
    rawAll.push(...chunk)
    if (chunk.length < BATCH) break
  }

  const all = rawAll.map((u) => ({
    ...u,
    is_active: u.is_active ?? true,
    is_vip: Boolean(u.is_vip),
    tier_name: u.tier_name ?? 'Đồng',
    total_spent: Number(u.total_spent ?? 0),
    completed_orders_count: Number(u.completed_orders_count ?? 0),
    order_count: Number(u.order_count ?? 0),
  }))

  const q = (params.keyword || '').trim().toLowerCase()
  let filtered = all.filter((u) => {
    if (params.role && params.role !== 'all' && u.role !== params.role) return false
    if (params.status === 'active' && u.is_active === false) return false
    if (params.status === 'blocked' && u.is_active !== false) return false
    if (params.vip === 'vip' && !u.is_vip) return false
    if (params.vip === 'regular' && u.is_vip) return false
    if (q) {
      const hay = `${u.full_name || ''} ${u.email || ''} ${u.phone || ''} ${u.user_id || ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  if (params.sort === 'name_asc') {
    filtered = [...filtered].sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '', 'vi'))
  } else if (params.sort === 'spent_desc') {
    filtered = [...filtered].sort((a, b) => b.total_spent - a.total_spent)
  } else if (params.sort === 'orders_desc') {
    filtered = [...filtered].sort((a, b) => b.completed_orders_count - a.completed_orders_count)
  }

  const page = Math.max(1, Number(params.page || 1))
  const limit = Math.min(200, Math.max(1, Number(params.limit || 20)))
  const start = (page - 1) * limit

  return {
    items: filtered.slice(start, start + limit),
    total: filtered.length,
    summary: {
      total_users: all.length,
      customer_count: all.filter((u) => u.role === 'user').length,
      admin_count: all.filter((u) => u.role === 'admin').length,
      vip_count: all.filter((u) => u.is_vip).length,
      blocked_count: all.filter((u) => u.is_active === false).length,
    },
  }
}



export const updateAdminUserRole = (id, role) =>
  patch(`/api/admin/users/${id}/role`, { role })

export const reviewMembershipTiers = () => post('/api/admin/membership/review')

export const updateAdminUserStatus = () =>
  notSupported('Backend hiện chưa có API khóa/mở khóa tài khoản.')
export const updateAdminUserAvatarUrl = () =>
  notSupported('Backend hiện chưa có API cập nhật avatar cho Admin.')
export const uploadAdminUserAvatar = () =>
  notSupported('Backend hiện chưa có API upload avatar cho Admin.')
export const deleteAdminUser = () =>
  notSupported('Backend hiện chưa có API xóa tài khoản.')

// ==========================================
// 6. ĐƠN HÀNG (ORDERS)
// ==========================================
export const fetchAdminOrders = (params = {}) =>
  get('/api/admin/orders', {
    page: params.page || 1,
    limit: params.limit || 20,
    ...(params.status && params.status !== 'all' ? { status: params.status } : {}),
    ...(params.payment_status && params.payment_status !== 'all'
      ? { payment_status: params.payment_status }
      : {}),
    ...(params.keyword ? { keyword: params.keyword } : {}),
    ...(params.from ? { from: params.from } : {}),
    ...(params.to ? { to: params.to } : {}),
  })

// Router orders.py dùng prefix "/orders" (không có /api)
export const fetchAdminOrderDetail = (orderId) => get(`/orders/${orderId}`)

export const updateAdminOrderStatus = (orderId, payload) =>
  patch(`/api/admin/orders/${orderId}/status`, payload)

// ==========================================
// 7. HOÀN TRẢ & HOÀN TIỀN (RETURNS)
// ==========================================
export const fetchAdminReturns = (params = {}) =>
  get('/api/admin/returns', {
    page: params.page || 1,
    limit: params.limit || 20,
    ...(params.status && params.status !== 'all' ? { status: params.status } : {}),
    ...(params.refund_status && params.refund_status !== 'all'
      ? { refund_status: params.refund_status }
      : {}),
    ...(params.keyword ? { keyword: params.keyword } : {}),
    ...(params.from ? { from: params.from } : {}),
    ...(params.to ? { to: params.to } : {}),
  })

// Router returns.py dùng "/returns/{id}" và "/admin/returns/..." (không có /api)
export const fetchAdminReturnDetail = (returnId) => get(`/returns/${returnId}`)
export const decideAdminReturn = (returnId, payload) =>
  patch(`/admin/returns/${returnId}/decision`, payload)
export const updateAdminReturnStatus = (returnId, payload) =>
  patch(`/admin/returns/${returnId}/status`, payload)
export const recordAdminRefund = (returnId, payload) =>
  post(`/admin/returns/${returnId}/refund`, payload)

// ==========================================
// 8. BÀI VIẾT (BLOGS - Nối trực tiếp với /blogs)
// ==========================================
export async function fetchAdminBlogs(params = {}) {
  const res = await get('/blogs', {
    page: params.page || 1,
    limit: Math.min(Number(params.limit || 20), 100),
    ...(params.keyword ? { keyword: params.keyword } : {}),
    ...(params.from ? { start_date: params.from } : {}),
    ...(params.to ? { end_date: params.to } : {}),
  })

  let items = toList(res).map((b) => ({
    ...b,
    cover_image: b.thumbnail_url || b.cover_image || null,
    author_name: b.author?.full_name || b.author_name || 'Quản trị viên',
  }))

  if (params.author_id) {
    items = items.filter((b) => String(b.user_id) === String(params.author_id))
  }
  if (params.status && params.status !== 'all') {
    items = items.filter((b) => b.status === params.status)
  }

  return {
    items,
    total: Number(res?.total ?? items.length),
  }
}

export async function fetchAdminBlogAuthors() {
  const res = await get('/blogs', { page: 1, limit: 100 })
  const items = toList(res)
  const map = new Map()
  items.forEach((b) => {
    if (b.author && !map.has(b.author.user_id)) {
      map.set(b.author.user_id, {
        user_id: b.author.user_id,
        full_name: b.author.full_name,
      })
    }
  })
  return Array.from(map.values())
}

export async function createAdminBlog({ title, content, coverImageFile }) {
  let thumbnail_url = null
  if (coverImageFile) {
    const uploaded = await uploadAdminImage('blogs', coverImageFile)
    thumbnail_url = uploaded?.image_url || null
  }
  return post('/blogs', {
    title,
    content,
    thumbnail_url,
  })
}

export async function updateAdminBlog(blogId, { title, content, coverImageFile, removeCoverImage = false }) {
  let thumbnail_url = undefined
  if (removeCoverImage) {
    thumbnail_url = null
  } else if (coverImageFile) {
    const uploaded = await uploadAdminImage('blogs', coverImageFile)
    thumbnail_url = uploaded?.image_url || null
  }
  return patch(`/blogs/${blogId}`, {
    ...(title !== undefined ? { title } : {}),
    ...(content !== undefined ? { content } : {}),
    ...(thumbnail_url !== undefined ? { thumbnail_url } : {}),
  })
}

export const updateAdminBlogStatus = () =>
  notSupported('Backend hiện chưa có API duyệt/từ chối trạng thái bài viết.')

export const deleteAdminBlog = (blogId) => remove(`/blogs/${blogId}`)

// ==========================================
// 9. ĐÁNH GIÁ (REVIEWS - Gộp từ /products/{id}/reviews)
// ==========================================
export async function fetchAdminReviews(params = {}) {
  const page = Number(params.page || 1)
  const limit = Number(params.limit || 20)

  // Trường hợp 1: Đã chọn 1 sản phẩm cụ thể
  if (params.product_id) {
    const res = await get(`/products/${params.product_id}/reviews`, {
      page,
      limit: Math.min(limit, 100),
      ...(params.rating ? { rating: params.rating } : {}),
      sort: 'newest',
    })
    const items = toList(res).map((r) => ({
      ...r,
      comment: r.content ?? r.comment ?? '',
    }))
    return {
      items,
      total: Number(res?.total ?? items.length),
    }
  }

  // Trường hợp 2: Chọn "Tất cả sản phẩm" -> Lấy danh sách SP rồi gom đánh giá
  const prodRes = await get('/api/products', { page: 1, limit: 50 })
  const products = toList(prodRes)

  const reviewResults = await Promise.all(
    products.map((p) =>
      get(`/products/${p.product_id}/reviews`, {
        page: 1,
        limit: 50,
        ...(params.rating ? { rating: params.rating } : {}),
        sort: 'newest',
      })
        .then((rRes) =>
          toList(rRes).map((r) => ({
            ...r,
            product_name: p.name ?? p.product_name,
            comment: r.content ?? r.comment ?? '',
          }))
        )
        .catch(() => [])
    )
  )

  let allReviews = reviewResults.flat()

  // Sắp xếp mới nhất lên đầu
  allReviews.sort((a, b) => Number(b.review_id) - Number(a.review_id))

  if (params.keyword) {
    const q = params.keyword.toLowerCase()
    allReviews = allReviews.filter(
      (r) =>
        (r.comment || '').toLowerCase().includes(q) ||
        (r.user_name || '').toLowerCase().includes(q) ||
        (r.product_name || '').toLowerCase().includes(q)
    )
  }

  const start = (page - 1) * limit
  return {
    items: allReviews.slice(start, start + limit),
    total: allReviews.length,
  }
}

export const fetchProductReviewsAdmin = (productId, params = {}) =>
  get(`/products/${productId}/reviews`, {
    page: params.page || 1,
    limit: params.limit || 50,
    sort: params.sort || 'newest',
  })

// Backend dùng DELETE /reviews/{id} để ẩn đánh giá
export const updateAdminReviewStatus = (reviewId, status) => {
  if (status === 'hidden') {
    return remove(`/reviews/${reviewId}`)
  }
  return notSupported('Backend hiện chỉ hỗ trợ ẩn đánh giá (DELETE /reviews/{id}), chưa hỗ trợ hiện lại.')
}

export const deleteAdminReview = (reviewId) => remove(`/reviews/${reviewId}`)

// ==========================================
// 10. VOUCHERS (Đã có đủ CRUD ở backend)
// ==========================================
export const fetchAdminVouchers = () => get('/api/admin/vouchers')
export const createAdminVoucher = (payload) => post('/api/admin/vouchers', payload)
export const updateAdminVoucher = (id, payload) => put(`/api/admin/vouchers/${id}`, payload)
export const deleteAdminVoucher = (id) => remove(`/api/admin/vouchers/${id}`)
