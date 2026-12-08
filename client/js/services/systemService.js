import { api } from './api.js';

export const systemService = {
  getHealth(signal = undefined) {
    return api.get('/health', { signal });
  },
  getOpenApiSpec(signal = undefined) {
    return api.get('/docs.json', { signal });
  },
};
