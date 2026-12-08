import { api } from './api.js';

export const dashboardService = {
  getStats(signal = undefined) {
    return api.get('/dashboard/stats', { signal });
  },
  getStockMovement(months = 6, signal = undefined) {
    return api.get('/dashboard/stock-movement', { query: { months }, signal });
  },
  getCategoryDistribution(signal = undefined) {
    return api.get('/dashboard/category-distribution', { signal });
  },
  getRecentActivity(limit = 10, signal = undefined) {
    return api.get('/dashboard/recent-activity', { query: { limit }, signal });
  },
};
