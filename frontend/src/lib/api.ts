import axios from 'axios';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000/api';

const api = axios.create({ baseURL: API, withCredentials: true });

api.interceptors.request.use((cfg) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) cfg.headers.Authorization = `Bearer ${token}`;
    cfg.headers['Accept-Language'] = document.documentElement.lang ?? 'en';
  }
  return cfg;
});

export default api;

export const productsApi = {
  getAll:      (p?: any)         => api.get('/products', { params: p }),
  getOne:      (id: string)      => api.get(`/products/${id}`),
  search:      (q: string, p?: any) => api.get('/products/search', { params: { q, ...p } }),
  categories:  ()                => api.get('/products/categories'),
};

export const authApi = {
  register: (d: any) => api.post('/auth/register', d),
  login:    (d: any) => api.post('/auth/login', d),
  refresh:  (t: string) => api.post('/auth/refresh', { refreshToken: t }),
  logout:   ()       => api.post('/auth/logout'),
};

export const ordersApi = {
  create:       (d: any)                      => api.post('/orders', d),
  getAll:       ()                             => api.get('/orders'),
  getOne:       (id: string)                   => api.get(`/orders/${id}`),
  updateStatus: (id: string, status: string)   => api.patch(`/orders/${id}/status`, { status }),
};

export const cartApi = {
  get:        ()                              => api.get('/cart'),
  add:        (productId: string, qty = 1)   => api.post('/cart/items', { productId, quantity: qty }),
  update:     (productId: string, qty: number) => api.patch(`/cart/items/${productId}`, { quantity: qty }),
  remove:     (productId: string)            => api.delete(`/cart/items/${productId}`),
  clear:      ()                             => api.delete('/cart'),
};

export const wishlistApi = {
  get:    ()              => api.get('/wishlist'),
  toggle: (id: string)    => api.post(`/wishlist/${id}`),
};

export const couponsApi = {
  validate: (code: string, total: number) => api.post('/coupons/validate', { code, orderTotal: total }),
};

export const adminApi = {
  metrics:   () => api.get('/admin/metrics'),
  orders:    () => api.get('/admin/orders'),
  inventory: () => api.get('/admin/inventory'),
  users:     () => api.get('/admin/users'),
};
