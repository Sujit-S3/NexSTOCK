import { renderDashboardPage } from './pages/dashboardPage.js';
import { renderProductsPage } from './pages/productsPage.js';
import { renderProductFormPage } from './pages/productFormPage.js';
import { renderProductDetailPage } from './pages/productDetailPage.js';
import { renderCategoriesPage } from './pages/categoriesPage.js';
import { renderSuppliersPage } from './pages/suppliersPage.js';
import { renderStockMovementPage } from './pages/stockMovementPage.js';
import { renderTransactionsPage } from './pages/transactionsPage.js';
import { renderAnalyticsPage } from './pages/analyticsPage.js';
import { renderReportsPage } from './pages/reportsPage.js';
import { renderSettingsPage } from './pages/settingsPage.js';
import { renderApiDocsPage } from './pages/apiDocsPage.js';
import { renderNotFoundPage } from './pages/notFoundPage.js';

export function matchRoute(pathname) {
  const clean = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  if (clean === '/' || clean === '/dashboard') {
    return {
      title: 'Dashboard',
      breadcrumb: 'NexSTOCK / Overview',
      render: (container, ctx) => renderDashboardPage(container, ctx),
    };
  }
  if (clean === '/products') {
    return {
      title: 'Products',
      breadcrumb: 'NexSTOCK / Inventory / Catalog',
      render: (container, ctx) => renderProductsPage(container, ctx),
    };
  }
  if (clean === '/products/new') {
    return {
      title: 'Add Product',
      breadcrumb: 'NexSTOCK / Inventory / New SKU',
      render: (container, ctx) => renderProductFormPage(container, ctx, {}),
    };
  }

  const editMatch = clean.match(/^\/products\/([a-fA-F0-9]{24})\/edit$/);
  if (editMatch) {
    return {
      title: 'Edit Product',
      breadcrumb: 'NexSTOCK / Inventory / Edit SKU',
      render: (container, ctx) => renderProductFormPage(container, ctx, { productId: editMatch[1] }),
    };
  }

  const detailMatch = clean.match(/^\/products\/([a-fA-F0-9]{24})$/);
  if (detailMatch) {
    return {
      title: 'Product Details',
      breadcrumb: 'NexSTOCK / Inventory / SKU Details',
      render: (container, ctx) => renderProductDetailPage(container, ctx, { productId: detailMatch[1] }),
    };
  }

  if (clean === '/categories') {
    return {
      title: 'Categories',
      breadcrumb: 'NexSTOCK / Inventory / Categories',
      render: (container, ctx) => renderCategoriesPage(container, ctx),
    };
  }
  if (clean === '/suppliers') {
    return {
      title: 'Suppliers',
      breadcrumb: 'NexSTOCK / Inventory / Suppliers',
      render: (container, ctx) => renderSuppliersPage(container, ctx),
    };
  }
  if (clean === '/stock-in') {
    return {
      title: 'Stock In',
      breadcrumb: 'NexSTOCK / Operations / Stock In',
      render: (container, ctx) => renderStockMovementPage(container, ctx, { mode: 'STOCK_IN' }),
    };
  }
  if (clean === '/stock-out') {
    return {
      title: 'Stock Out',
      breadcrumb: 'NexSTOCK / Operations / Stock Out',
      render: (container, ctx) => renderStockMovementPage(container, ctx, { mode: 'STOCK_OUT' }),
    };
  }
  if (clean === '/transactions') {
    return {
      title: 'Transaction History',
      breadcrumb: 'NexSTOCK / Operations / Audit Trail',
      render: (container, ctx) => renderTransactionsPage(container, ctx),
    };
  }
  if (clean === '/analytics') {
    return {
      title: 'Analytics',
      breadcrumb: 'NexSTOCK / Intelligence / Analytics',
      render: (container, ctx) => renderAnalyticsPage(container, ctx),
    };
  }
  if (clean === '/reports') {
    return {
      title: 'Reports',
      breadcrumb: 'NexSTOCK / Operations / Reports',
      render: (container, ctx) => renderReportsPage(container, ctx),
    };
  }
  if (clean === '/settings') {
    return {
      title: 'Settings',
      breadcrumb: 'NexSTOCK / System / Settings',
      render: (container, ctx) => renderSettingsPage(container, ctx),
    };
  }
  if (clean === '/api-docs') {
    return {
      title: 'API Documentation',
      breadcrumb: 'NexSTOCK / System / OpenAPI Docs',
      render: (container, ctx) => renderApiDocsPage(container, ctx),
    };
  }

  return {
    title: 'Page Not Found',
    breadcrumb: 'NexSTOCK / 404',
    render: (container, ctx) => renderNotFoundPage(container, ctx),
  };
}
