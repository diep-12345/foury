import { get, post, put, patch, remove, upload } from '../apiClient.js'

const toList = (res) => (Array.isArray(res) ? res : res?.items ?? [])
const notSupported = (msg) => Promise.reject(new Error(msg))

// ==========================================
// 1. UPLOAD ẢNH DÙNG CHUNG
// ==========================================
async function validateImageFile(file) {
  if (!(file instanceof File)) {
    throw new Error('Vui lòng chọn một tệp ảnh hợp lệ.')
  }

  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const isJpeg = signature[0] === 0xff
    && signature[1] === 0xd8
    && signature[2] === 0xff
  const isPng = signature[0] === 0x89
    && signature[1] === 0x50
    && signature[2] === 0x4e
    && signature[3] === 0x47
    && signature[4] === 0x0d
    && signature[5] === 0x0a
    && signature[6] === 0x1a
    && signature[7] === 0x0a

  if (!isJpeg && !isPng) {
    throw new Error('Tệp không phải ảnh JPEG hoặc PNG hợp lệ.')
  }

  try {
    await createImageBitmap(file)
  } catch {
    throw new Error('Nội dung tệp ảnh không hợp lệ.')
  }
}

export const uploadAdminImage = async (folder, file) => {
  await validateImageFile(file)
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
    ...(params.group_by ? { group_by: params.group_by } : {}),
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
  const res = await get('/api/admin/products', {
    page: params.page || 1,
    limit: Math.min(Number(params.limit || 20), 100),
    sort: params.sort || 'newest',
    status: params.status || 'all',
    ...(params.keyword ? { keyword: params.keyword } : {}),
    ...(params.category_id ? { category_id: params.category_id } : {}),
  })

  const items = toList(res).map((p) => ({
    ...p,
    product_name: p.product_name ?? p.name ?? '',
  }))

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
  get('/api/admin/categories', {
    ...(params.active !== undefined ? { active: params.active } : {}),
  })

export const createAdminCategory = (payload) =>
  post('/api/admin/categories', {
    name: payload.name,
    slug: payload.slug,
  })
export const updateAdminCategory = (id, payload) =>
  patch(`/api/admin/categories/${id}`, payload)
export const deleteAdminCategory = (id) =>
  remove(`/api/admin/categories/${id}`)

// ==========================================
// 5. NGƯỜI DÙNG & HẠNG THÀNH VIÊN (USERS)
// ==========================================
export const fetchAdminUsers = (params = {}) =>
  get('/api/admin/users', {
    skip: Math.max(0, Number(params.skip ?? 0)),
    limit: Math.min(Math.max(1, Number(params.limit ?? 100)), 100),
    ...(params.rank ? { rank: params.rank } : {}),
  })

export const fetchAdminMembershipTiers = () =>
  get('/api/admin/membership/tiers')

export const createAdminMembershipTier = (payload) =>
  post('/api/admin/membership/tiers', payload)

export const updateAdminMembershipTier = (tierId, payload) =>
  patch(`/api/admin/membership/tiers/${tierId}`, payload)

export const deleteAdminMembershipTier = (tierId) =>
  remove(`/api/admin/membership/tiers/${tierId}`)

let _usersCache = null
let _usersCacheAt = 0
let _usersInFlight = null
const USERS_CACHE_TTL = 30_000

export function invalidateAdminUsersCache() {
  _usersCache = null
  _usersCacheAt = 0
  _usersInFlight = null
}

async function loadAllUsersCached() {
  const now = Date.now()
  if (_usersCache && now - _usersCacheAt < USERS_CACHE_TTL) {
    return _usersCache
  }
  if (_usersInFlight) {
    return _usersInFlight
  }

  _usersInFlight = (async () => {
    const BATCH = 100
    const MAX_PAGES = 200
    const rawAll = []

    for (let i = 0; i < MAX_PAGES; i++) {
      const res = await get('/api/admin/users', {
        skip: i * BATCH,
        limit: BATCH,
      })
      const chunk = toList(res)
      rawAll.push(...chunk)
      if (chunk.length < BATCH) break
    }

    const mapped = rawAll.map((u) => {
      const tierCode = (u.membership_tier?.code || u.tier_code || '').toLowerCase()
      const tierName = u.membership_tier?.name || u.tier_name || 'Đồng'
      return {
        ...u,
        is_active: u.is_active ?? true,
        is_vip: Boolean(u.is_vip || tierCode === 'gold' || tierCode === 'diamond'),
        tier_code: tierCode || 'bronze',
        tier_name: tierName,
        total_spent: Number(u.total_spent ?? 0),
        completed_orders_count: Number(u.completed_orders_count ?? 0),
        order_count: Number(u.order_count ?? 0),
      }
    })

    _usersCache = mapped
    _usersCacheAt = Date.now()
    return mapped
  })().finally(() => {
    _usersInFlight = null
  })

  return _usersInFlight
}

export async function fetchAdminUsersManage(params = {}) {
  const all = await loadAllUsersCached()

  const q = (params.keyword || '').trim().toLowerCase()
  const rankFilter = (params.rank || '').trim().toLowerCase()

  let filtered = all.filter((u) => {
    if (params.role && params.role !== 'all' && u.role !== params.role) return false
    if (params.status === 'active' && u.is_active === false) return false
    if (params.status === 'blocked' && u.is_active !== false) return false
    if (rankFilter && rankFilter !== 'all' && u.tier_code !== rankFilter) return false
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
  const limit = Math.min(100, Math.max(1, Number(params.limit || 20)))
  const start = (page - 1) * limit

  return {
    items: filtered.slice(start, start + limit),
    total: filtered.length,
    summary: {
      total_users: all.length,
      customer_count: all.filter((u) => u.role === 'user').length,
      admin_count: all.filter((u) => u.role === 'admin').length,
      blocked_count: all.filter((u) => u.is_active === false).length,
    },
  }
}

export const updateAdminUserRole = (id, role) =>
  patch(`/api/admin/users/${id}/role`, { role }).then((res) => {
    invalidateAdminUsersCache()
    return res
  })

export const reviewMembershipTiers = () =>
  post('/api/admin/membership/review').then((res) => {
    invalidateAdminUsersCache()
    return res
  })

export const updateAdminUserStatus = (id, isActive) =>
  patch(`/api/admin/users/${id}/status`, { is_active: isActive }).then((res) => {
    invalidateAdminUsersCache()
    return res
  })

export const updateAdminUserAvatarUrl = () =>
  notSupported('Backend hiện chưa có API cập nhật avatar cho Admin.')

export const uploadAdminUserAvatar = () =>
  notSupported('Backend hiện chưa có API upload avatar cho Admin.')

export const deleteAdminUser = (id) =>
  remove(`/api/admin/users/${id}`).then((res) => {
    invalidateAdminUsersCache()
    return res
  })

// ==========================================
// 6. ĐƠN HÀNG (ORDERS)
// ==========================================
const ORDER_STATUS_KEYS = [
  'pending',
  'confirmed',
  'shipping',
  'delivered',
  'cancelled',
  'returned',
]

export async function fetchAdminOrders(params = {}) {
  const baseQuery = {
    ...(params.payment_status && params.payment_status !== 'all'
      ? { payment_status: params.payment_status }
      : {}),
    ...(params.keyword ? { keyword: params.keyword } : {}),
    ...(params.from ? { from: params.from } : {}),
    ...(params.to ? { to: params.to } : {}),
  }

  const [listRes, allRes, ...statusResList] = await Promise.all([
    get('/api/admin/orders', {
      page: params.page || 1,
      limit: params.limit || 20,
      ...(params.status && params.status !== 'all' ? { status: params.status } : {}),
      ...baseQuery,
    }),
    get('/api/admin/orders', { page: 1, limit: 1, ...baseQuery }).catch(() => null),
    ...ORDER_STATUS_KEYS.map((status) =>
      get('/api/admin/orders', { page: 1, limit: 1, status, ...baseQuery }).catch(() => null)
    ),
  ])

  const status_counts = {
    all: Number(allRes?.total ?? listRes?.total ?? 0),
  }
  ORDER_STATUS_KEYS.forEach((status, idx) => {
    status_counts[status] = Number(statusResList[idx]?.total ?? 0)
  })

  return {
    ...(typeof listRes === 'object' && listRes !== null ? listRes : {}),
    items: toList(listRes),
    total: Number(listRes?.total ?? toList(listRes).length),
    status_counts,
  }
}


export const fetchAdminOrderDetail = (orderId) => get(`/api/admin/orders/${orderId}`)

export const updateAdminOrderStatus = (orderId, payload) =>
  patch(`/api/admin/orders/${orderId}/status`, payload)

// ==========================================
// 7. HOÀN TRẢ & HOÀN TIỀN (RETURNS)
// ==========================================
export const fetchAdminReturns = (params = {}) =>
  get('/admin/returns', {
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

export const fetchAdminReturnDetail = (returnId) => get(`/admin/returns/${returnId}`)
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
    ...(params.title ? { title: params.title } : {}),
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

export const updateAdminBlogStatus = (blogId, status) =>
  patch(`/api/admin/blogs/${blogId}/status`, { status })

export const deleteAdminBlog = (blogId) => remove(`/blogs/${blogId}`)

export const fetchAdminBlogComments = (blogId, params = {}) =>
  get(`/blogs/${blogId}/comments`, {
    page: params.page || 1,
    limit: params.limit || 50,
  })

export const deleteAdminBlogComment = (commentId) =>
  remove(`/blogs/comments/${commentId}`)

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
      ...(params.from ? { from: params.from } : {}),
      ...(params.to ? { to: params.to } : {}),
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

  if (params.from || params.to) {
    allReviews = allReviews.filter((r) => {
      const raw = r.created_at ?? r.createdAt ?? r.reviewed_at ?? r.published_at
      if (!raw) return false
      const day = String(raw).slice(0, 10)
      if (params.from && day < params.from) return false
      if (params.to && day > params.to) return false
      return true
    })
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
// 10. MÃ GIẢM GIÁ (VOUCHERS)
// ==========================================
export const fetchAdminVouchers = (params = {}) =>
  get('/api/admin/vouchers', params)

export const fetchAdminVoucherDetail = (voucherId) =>
  get(`/api/admin/vouchers/${voucherId}`)

export const createAdminVoucher = (payload) =>
  post('/api/admin/vouchers', payload)

export const updateAdminVoucher = (voucherId, payload) =>
  put(`/api/admin/vouchers/${voucherId}`, payload)

export const deleteAdminVoucher = (voucherId) =>
  remove(`/api/admin/vouchers/${voucherId}`)

export const fetchAdminVoucherUsers = (voucherId) =>
  get(`/api/admin/vouchers/${voucherId}/users`)

export const assignAdminVoucherUsers = (voucherId, payload) =>
  post(`/api/admin/vouchers/${voucherId}/assign`, payload)


export const updateAdminMyAvatar = async (file, currentUser) => {
  const uploaded = await uploadAdminImage('avatars', file)
  const avatarUrl = uploaded?.image_url || uploaded?.url
  if (!avatarUrl) {
    throw new Error('Không lấy được đường dẫn ảnh sau khi tải lên.')
  }

  const profile = currentUser?.full_name && currentUser?.phone
    ? currentUser
    : await get('/api/users/me')

  return put('/api/users/me', {
    full_name: profile.full_name,
    phone: profile.phone,
    avatar_url: avatarUrl,
  })
}

export const changeAdminMyPassword = ({ old_password, new_password }) =>
  put('/api/users/change-password', { old_password, new_password })

export const fetchMyAdminProfile = () => get('/api/users/me')
