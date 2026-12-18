export const createOrder = (data = {}) => ({ items: [], total_amount: 0, status: 'pending', ...data })
