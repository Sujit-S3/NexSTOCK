const DEFAULT_API_BASE_URL = '/api/v1';
const STORAGE_PREFIX = 'nexstock_ui_';

export const APP_CONFIG = {
  appName: 'NexSTOCK',
  tagline: 'Manage Smarter. Track Better. Grow Faster.',
  defaultApiBaseUrl: DEFAULT_API_BASE_URL,
  requestTimeoutMs: 12000,
  defaultPageSize: 10,
  storagePrefix: STORAGE_PREFIX,
};

export function getApiBaseUrl() {
  try {
    const custom = localStorage.getItem(`${STORAGE_PREFIX}apiBaseUrl`);
    if (custom && custom.trim()) {
      return custom.trim().replace(/\/+$/, '');
    }
  } catch {
    // Ignore storage access errors in non-browser test contexts
  }
  return DEFAULT_API_BASE_URL;
}

export function setApiBaseUrl(url) {
  try {
    const cleaned = String(url || '').trim().replace(/\/+$/, '');
    if (!cleaned || cleaned === DEFAULT_API_BASE_URL) {
      localStorage.removeItem(`${STORAGE_PREFIX}apiBaseUrl`);
    } else {
      localStorage.setItem(`${STORAGE_PREFIX}apiBaseUrl`, cleaned);
    }
  } catch {
    // Ignore
  }
}
