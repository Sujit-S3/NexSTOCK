import { api } from './api.js';

export const categoryService = {
  list(params = {}, signal = undefined) {
    return api.get('/categories', { query: params, signal });
  },
  getById(id, signal = undefined) {
    return api.get(`/categories/${id}`, { signal });
  },
  create(payload) {
    return api.post('/categories', payload);
  },
  update(id, payload) {
    return api.put(`/categories/${id}`, payload);
  },
  remove(id) {
    return api.delete(`/categories/${id}`);
  },
};
