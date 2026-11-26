import { http } from './client';

const q = (params) => ({ params });

/* ---------- Xác thực ---------- */
export const authApi = {
  login: (body) => http.post('/auth/login', body),
  refresh: (refreshToken) => http.post('/auth/refresh', { refreshToken }),
  logout: (refreshToken) => http.post('/auth/logout', { refreshToken }),
  me: () => http.get('/auth/me'),
  changePassword: (body) => http.post('/auth/change-password', body),
};

/* ---------- Nhân viên ---------- */
export const userApi = {
  list: (params) => http.get('/users', q(params)),
  create: (body) => http.post('/users', body),
  update: (id, body) => http.put(`/users/${id}`, body),
  setActive: (id, active) => http.patch(`/users/${id}/status`, { active }),
  resetPassword: (id) => http.post(`/users/${id}/reset-password`),
  remove: (id) => http.delete(`/users/${id}`),
};

/* ---------- Danh mục & món ---------- */
export const categoryApi = {
  list: () => http.get('/categories'),
  create: (body) => http.post('/categories', body),
  update: (id, body) => http.put(`/categories/${id}`, body),
  remove: (id) => http.delete(`/categories/${id}`),
};

export const menuApi = {
  list: (params) => http.get('/menu-items', q(params)),
  get: (id) => http.get(`/menu-items/${id}`),
  create: (body) => http.post('/menu-items', body),
  update: (id, body) => http.put(`/menu-items/${id}`, body),
  remove: (id) => http.delete(`/menu-items/${id}`),
  setAvailability: (id, available) => http.patch(`/menu-items/${id}/availability`, { available }),
  uploadImage: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return http.post('/uploads/images', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
};

/* ---------- Bàn ---------- */
export const tableApi = {
  list: (params) => http.get('/tables', q(params)),
  create: (body) => http.post('/tables', body),
  update: (id, body) => http.put(`/tables/${id}`, body),
  remove: (id) => http.delete(`/tables/${id}`),
  regenerateQr: (id) => http.post(`/tables/${id}/regenerate-qr`),
  merge: (body) => http.post('/tables/merge', body),
  split: (body) => http.post('/tables/split', body),
};

/* ---------- Khuyến mãi ---------- */
export const promoApi = {
  list: (params) => http.get('/promotions', q(params)),
  create: (body) => http.post('/promotions', body),
  update: (id, body) => http.put(`/promotions/${id}`, body),
  remove: (id) => http.delete(`/promotions/${id}`),
  validate: (body) => http.post('/promotions/validate', body),
};

/* ---------- Khách (public, xác thực bằng X-Session-Token) ---------- */
export const publicApi = {
  table: (qrToken) => http.get(`/public/tables/${qrToken}`),
  openSession: (body) => http.post('/public/sessions', body),
  currentSession: () => http.get('/public/sessions/current'),
  menu: () => http.get('/public/menu'),
  bestSellers: (limit = 8) => http.get('/public/recommendations/best-sellers', q({ limit })),
  together: (itemIds, limit = 6) =>
    http.get('/public/recommendations/frequently-together', q({ itemIds: itemIds.join(','), limit })),
  placeOrder: (body) => http.post('/public/orders', body),
  orders: () => http.get('/public/orders'),
  cancelOrder: (id) => http.post(`/public/orders/${id}/cancel`),
  cancelItem: (id) => http.post(`/public/order-items/${id}/cancel`),
  request: (body) => http.post('/public/requests', body),
  review: (body) => http.post('/public/reviews', body),
};

/* ---------- Phiên bàn / đơn (nhân viên) ---------- */
export const sessionApi = {
  list: (params) => http.get('/sessions', q(params)),
  get: (id) => http.get(`/sessions/${id}`),
  open: (body) => http.post('/sessions', body),
  bill: (id, params) => http.get(`/sessions/${id}/bill`, q(params)),
  close: (id) => http.post(`/sessions/${id}/close`),
};

export const orderApi = {
  list: (params) => http.get('/orders', q(params)),
  create: (body) => http.post('/orders', body),
  confirm: (id) => http.post(`/orders/${id}/confirm`),
  reject: (id, reason) => http.post(`/orders/${id}/reject`, { reason }),
  cancelItem: (itemId, reason) => http.post(`/order-items/${itemId}/cancel`, { reason }),
  setItemStatus: (itemId, status) => http.patch(`/order-items/${itemId}/status`, { status }),
};

export const kitchenApi = {
  items: (params) => http.get('/kitchen/items', q(params)),
};

export const requestApi = {
  list: (params) => http.get('/requests', q(params)),
  resolve: (id) => http.post(`/requests/${id}/resolve`),
};

/* ---------- Thanh toán ---------- */
export const paymentApi = {
  create: (body) => http.post('/payments', body),
  confirm: (id) => http.post(`/payments/${id}/confirm`),
  list: (params) => http.get('/payments', q(params)),
  invoice: (id) => http.get(`/invoices/${id}`),
  refund: (id, body) => http.post(`/payments/${id}/refund`, body),
};

/* ---------- Đơn mang về (tạo tại quầy, thu tiền trước) ---------- */
export const takeawayApi = {
  create: (body) => http.post('/takeaway-orders', body),
  list: (params) => http.get('/takeaway-orders', q(params)),
  deliver: (id) => http.post(`/takeaway-orders/${id}/deliver`),
  cancel: (id, reason) => http.post(`/takeaway-orders/${id}/cancel`, { reason }),
};

/* ---------- Cài đặt: tài khoản nhận tiền, thông tin nhà hàng ---------- */
export const settingsApi = {
  get: () => http.get('/settings'),
  update: (body) => http.put('/settings', body),
};

/* ---------- Báo cáo ---------- */
export const reportApi = {
  summary: (params) => http.get('/reports/summary', q(params)),
  revenue: (params) => http.get('/reports/revenue', q(params)),
  topItems: (params) => http.get('/reports/top-items', q(params)),
  peakHours: (params) => http.get('/reports/peak-hours', q(params)),
  forecast: (params) => http.get('/reports/forecast', q(params)),
};

export const customerApi = {
  list: (params) => http.get('/customers', q(params)),
  orders: (id) => http.get(`/customers/${id}/orders`),
};

export const reviewApi = {
  list: (params) => http.get('/reviews', q(params)),
  stats: () => http.get('/reviews/stats'),
};

export const logApi = {
  list: (params) => http.get('/activity-logs', q(params)),
};
