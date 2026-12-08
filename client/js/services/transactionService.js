import { api } from './api.js';

export function generateIdempotencyKey(prefix = 'txn') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const transactionService = {
  list(params = {}, signal = undefined) {
    return api.get('/transactions', { query: params, signal });
  },
  getById(id, signal = undefined) {
    return api.get(`/transactions/${id}`, { signal });
  },
  stockIn(payload, idempotencyKey = generateIdempotencyKey('in')) {
    return api.post('/transactions/stock-in', payload, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  },
  stockOut(payload, idempotencyKey = generateIdempotencyKey('out')) {
    return api.post('/transactions/stock-out', payload, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  },
};
