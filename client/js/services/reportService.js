import { api } from './api.js';
import { getApiBaseUrl } from '../config.js';

export const reportService = {
  getReport(params = {}, signal = undefined) {
    const type = params.type || 'inventory';
    if (type === 'low-stock' || type === 'out-of-stock') {
      return api.get('/reports/low-stock', {
        query: { ...params, onlyOutOfStock: type === 'out-of-stock' ? 'true' : undefined },
        signal,
      });
    }
    if (type === 'transactions') {
      return api.get('/reports/transactions', { query: params, signal });
    }
    return api.get('/reports/inventory', { query: params, signal });
  },
  exportCsvText(params = {}) {
    return api.get('/reports/export', {
      query: { ...params, format: 'csv' },
      responseType: 'text',
    });
  },
  getExportUrl(params = {}) {
    const qs = new URLSearchParams({ ...params, format: 'csv' });
    return `${getApiBaseUrl()}/reports/export?${qs.toString()}`;
  },
};
