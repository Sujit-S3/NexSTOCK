import { el, clear, icon } from '../utils/dom.js';

const NAV_SECTIONS = [
  {
    label: 'Overview',
    items: [
      { path: '/dashboard', label: 'Dashboard', icon: 'bi-speedometer2' },
      { path: '/analytics', label: 'Analytics', icon: 'bi-graph-up-arrow' },
    ],
  },
  {
    label: 'Inventory',
    items: [
      { path: '/products', label: 'Products', icon: 'bi-box-seam', badgeKey: 'lowStock' },
      { path: '/products/new', label: 'Add Product', icon: 'bi-plus-square' },
      { path: '/categories', label: 'Categories', icon: 'bi-tags' },
      { path: '/suppliers', label: 'Suppliers', icon: 'bi-truck' },
    ],
  },
  {
    label: 'Stock Operations',
    items: [
      { path: '/stock-in', label: 'Stock In', icon: 'bi-box-arrow-in-down' },
      { path: '/stock-out', label: 'Stock Out', icon: 'bi-box-arrow-up' },
      { path: '/transactions', label: 'Transactions', icon: 'bi-arrow-left-right' },
      { path: '/reports', label: 'Reports', icon: 'bi-file-earmark-bar-graph' },
    ],
  },
  {
    label: 'System',
    items: [
      { path: '/api-docs', label: 'API Docs', icon: 'bi-code-square' },
      { path: '/settings', label: 'Settings', icon: 'bi-sliders' },
    ],
  },
];

export function renderSidebar({ currentPath = '/dashboard', lowStockAlertCount = 0, onNavigate }) {
  const sidebar = document.getElementById('app-sidebar');
  if (!sidebar) return;
  clear(sidebar);

  const brandHeader = el('div', { className: 'sidebar-brand' }, [
    el(
      'a',
      {
        className: 'brand-link',
        attrs: { href: '/dashboard', 'data-nav': 'true' },
        on: {
          click: (e) => {
            e.preventDefault();
            onNavigate('/dashboard');
          },
        },
      },
      [
        el('img', {
          className: 'brand-logo',
          attrs: { src: '/assets/logo.svg', alt: 'NexSTOCK logo' },
        }),
        el('div', { className: 'brand-text' }, [
          el('span', { className: 'brand-name', text: 'NexSTOCK' }),
          el('span', { className: 'brand-tagline', text: 'Manage Smarter. Track Better.' }),
        ]),
      ]
    ),
  ]);

  const nav = el('nav', { className: 'sidebar-nav', attrs: { 'aria-label': 'Main sidebar menu' } });

  for (const section of NAV_SECTIONS) {
    nav.appendChild(el('div', { className: 'nav-section-label', text: section.label }));

    for (const item of section.items) {
      const isActive =
        item.path === '/dashboard'
          ? currentPath === '/' || currentPath === '/dashboard'
          : item.path === '/products'
          ? currentPath === '/products' ||
            (currentPath.startsWith('/products/') && currentPath !== '/products/new')
          : currentPath === item.path;

      const link = el(
        'a',
        {
          className: `nav-item-link${isActive ? ' active' : ''}`,
          attrs: {
            href: item.path,
            title: item.label,
            'aria-current': isActive ? 'page' : null,
          },
          on: {
            click: (e) => {
              e.preventDefault();
              onNavigate(item.path);
            },
          },
        },
        [icon(item.icon), el('span', { className: 'nav-label', text: item.label })]
      );

      if (item.badgeKey === 'lowStock' && lowStockAlertCount > 0) {
        link.appendChild(
          el('span', {
            className: 'nav-badge',
            attrs: { title: `${lowStockAlertCount} low/out-of-stock item(s)` },
            text: String(lowStockAlertCount),
          })
        );
      }

      nav.appendChild(link);
    }
  }

  const footer = el('div', { className: 'sidebar-footer' }, [
    el('div', { className: 'sidebar-footer-card' }, [
      el('div', { className: 'fw-semibold text-success mb-1 d-flex align-items-center gap-2' }, [
        icon('bi-shield-check'),
        el('span', { text: 'Live REST API Connected' }),
      ]),
      el('div', {
        className: 'text-secondary',
        text: 'Atomic MongoDB persistence & audit logging active.',
      }),
    ]),
  ]);

  sidebar.append(brandHeader, nav, footer);
}
