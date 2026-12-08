import { api } from './api.js';

export const supplierService = {
  list(params = {}, signal = undefined) {
    return api.get('/suppliers', { query: params, signal });
  },
  getById(id, signal = undefined) {
    return api.get(`/suppliers/${id}`, { signal });
  },
  create(payload) {
    return api.post('/suppliers', payload);
  },
  update(id, payload) {
    return api.put(`/suppliers/${id}`, payload);
  },
  remove(id) {
    return api.delete(`/suppliers/${id}`);
  },
};
