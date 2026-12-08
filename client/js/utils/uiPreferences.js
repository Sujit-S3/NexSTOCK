import { APP_CONFIG } from '../config.js';

const KEY = (name) => `${APP_CONFIG.storagePrefix}${name}`;

export function getTheme() {
  try {
    const saved = localStorage.getItem(KEY('theme'));
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyTheme(theme) {
  const normalized = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', normalized);
  try {
    localStorage.setItem(KEY('theme'), normalized);
  } catch {
    // Ignore
  }
  return normalized;
}

export function getSidebarCollapsed() {
  try {
    return localStorage.getItem(KEY('sidebarCollapsed')) === 'true';
  } catch {
    return false;
  }
}

export function setSidebarCollapsed(collapsed) {
  try {
    localStorage.setItem(KEY('sidebarCollapsed'), String(Boolean(collapsed)));
  } catch {
    // Ignore
  }
}

export function getDefaultPageSize() {
  try {
    const val = parseInt(localStorage.getItem(KEY('pageSize')), 10);
    return [10, 20, 50].includes(val) ? val : APP_CONFIG.defaultPageSize;
  } catch {
    return APP_CONFIG.defaultPageSize;
  }
}

export function setDefaultPageSize(size) {
  try {
    localStorage.setItem(KEY('pageSize'), String(size));
  } catch {
    // Ignore
  }
}
