import { el, clear, icon } from '../utils/dom.js';
import { getTheme } from '../utils/uiPreferences.js';

export function renderTopbar({
  title = 'Dashboard',
  breadcrumb = 'NexSTOCK',
  onToggleCollapse,
  onToggleMobileNav,
  onToggleTheme,
  onNavigate,
  apiStatus = 'checking',
}) {
  const topbar = document.getElementById('app-topbar');
  if (!topbar) return;
  clear(topbar);

  const theme = getTheme();

  const left = el('div', { className: 'topbar-left' }, [
    el(
      'button',
      {
        className: 'btn-icon d-lg-none',
        attrs: { type: 'button', 'aria-label': 'Open navigation menu' },
        on: { click: onToggleMobileNav },
      },
      [icon('bi-list', 'fs-5')]
    ),
    el(
      'button',
      {
        className: 'btn-icon d-none d-lg-inline-flex',
        attrs: { type: 'button', 'aria-label': 'Toggle sidebar width', title: 'Collapse/Expand sidebar' },
        on: { click: onToggleCollapse },
      },
      [icon('bi-layout-sidebar-inset')]
    ),
    el('div', { className: 'topbar-title-group' }, [
      el('h1', { className: 'topbar-page-title', text: title }),
      el('div', { className: 'topbar-breadcrumb', text: breadcrumb }),
    ]),
  ]);

  const statusClass =
    apiStatus === 'online'
      ? 'nx-badge-success'
      : apiStatus === 'offline'
      ? 'nx-badge-danger'
      : 'nx-badge-neutral';
  const statusLabel =
    apiStatus === 'online' ? 'API Online' : apiStatus === 'offline' ? 'API Offline' : 'Connecting...';

  const right = el('div', { className: 'topbar-actions' }, [
    el('span', { className: `nx-badge ${statusClass} d-none d-sm-inline-flex`, attrs: { title: 'Backend REST API health status' } }, [
      icon('bi-hdd-network'),
      el('span', { text: statusLabel }),
    ]),
    el(
      'button',
      {
        className: 'btn-icon',
        attrs: {
          type: 'button',
          'aria-label': `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`,
          title: `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`,
        },
        on: { click: onToggleTheme },
      },
      [icon(theme === 'dark' ? 'bi-sun' : 'bi-moon-stars')]
    ),
    el(
      'button',
      {
        className: 'btn-nx-primary',
        attrs: { type: 'button' },
        on: { click: () => onNavigate('/products/new') },
      },
      [icon('bi-plus-lg'), el('span', { className: 'd-none d-md-inline', text: 'New Product' })]
    ),
  ]);

  topbar.append(left, right);
}
