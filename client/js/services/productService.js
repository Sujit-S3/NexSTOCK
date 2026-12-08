import { api } from './api.js';

export const productService = {
  list(params = {}, signal = undefined) {
    return api.get('/products', { query: params, signal });
  },
  getLowStock(params = {}, signal = undefined) {
    return api.get('/products/low-stock', { query: params, signal });
  },
  getById(id, signal = undefined) {
    return api.get(`/products/${id}`, { signal });
  },
  create(payload) {
    return api.post('/products', payload);
  },
  update(id, payload) {
    return api.put(`/products/${id}`, payload);
  },
  patch(id, payload) {
    return api.patch(`/products/${id}`, payload);
  },
  remove(id, mode = undefined) {
    return api.delete(`/products/${id}`, { query: mode ? { mode } : undefined });
  },
};
