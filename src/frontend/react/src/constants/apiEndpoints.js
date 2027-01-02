// khai báo các endpoint của API để sử dụng trong ứng dụng React 
export const API_ENDPOINTS = {
  auth: {
    register: '/api/auth/register',
    verifyEmail: '/api/auth/verify-email',
    resendVerification: '/api/auth/resend-verification',
    login: '/api/auth/login',
    logout: '/api/auth/logout',
    forgotPassword: '/api/auth/forgot-password',
    resetPassword: '/api/auth/reset-password',
  },

  users: {
    profile: '/api/users/me',
    changePassword: '/api/users/change-password',
  },

  addresses: {
    base: '/api/users/me/addresses',
  },

  products: {
    base: '/api/products',
    categories: '/api/categories',
  },

  reviews: {
    product: (productId) => `/products/${productId}/reviews`,
    detail: (reviewId) => `/reviews/${reviewId}`,
    images: (reviewId) => `/reviews/${reviewId}/images`,
  },

  cart: {
    base: '/api/cart',
    items: '/api/cart/items',
    clear: '/api/cart/clear',
  },

  chat: {
    sessions: '/chat/sessions',
    sizeRecommendation: '/chat/size-recommendation',
  },

  blogs: {
    base: '/blogs',
  },

  orders: {
    checkout: '/orders/checkout',
    base: '/orders',
    myOrders: '/orders/my',
    detail: (orderId) => `/orders/${orderId}`,
    cancel: (orderId) => `/orders/${orderId}/cancel`,
    statusHistory: (orderId) => `/orders/${orderId}/status-history`,
  },

  returns: {
    myReturns: '/returns/my',
    detail: (returnId) => `/returns/${returnId}`,
    orderReturns: (orderId) => `/orders/${orderId}/returns`,
    uploadImages: (orderId) => `/orders/${orderId}/returns/images`,
  },
}
