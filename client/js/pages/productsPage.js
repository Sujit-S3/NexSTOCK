import { productService } from '../services/productService.js';
import { categoryService } from '../services/categoryService.js';
import { supplierService } from '../services/supplierService.js';
import { createAbortScope } from '../services/api.js';
import { el, clear, icon, createSkeletonRows, createEmptyState, createErrorState } from '../utils/dom.js';
import { formatCurrency, debounce, getStockBadgeInfo } from '../utils/formatters.js';
import { getDefaultPageSize } from '../utils/uiPreferences.js';
import { renderPagination } from '../components/pagination.js';
import { confirmAction } from '../components/modal.js';
import { showToast } from '../components/toast.js';

export async function renderProductsPage(container, ctx) {
  const scope = createAbortScope();
  const initialQuery = new URLSearchParams(window.location.search);

  const state = {
    page: Math.max(1, parseInt(initialQuery.get('page'), 10) || 1),
    limit: getDefaultPageSize(),
    search: initialQuery.get('search') || '',
    category: initialQuery.get('category') || '',
    supplier: initialQuery.get('supplier') || '',
    stockStatus: initialQuery.get('stockStatus') || '',
    status: initialQuery.get('status') || 'active',
    sortBy: initialQuery.get('sortBy') || 'createdAt',
    order: initialQuery.get('order') || 'desc',
  };

  let categories = [];
  let suppliers = [];

  clear(container);
  const root = el('div', { className: 'page-enter' });
  container.appendChild(root);

  const header = el('div', { className: 'nx-card mb-3 d-flex flex-wrap align-items-center justify-content-between gap-3' }, [
    el('div', {}, [
      el('h2', { className: 'h4 mb-1 fw-bold', text: 'Product Catalog' }),
      el('p', {
        className: 'text-secondary small mb-0',
        text: 'Search, filter, sort, and manage enterprise SKU inventory backed by MongoDB.',
      }),
    ]),
    el('div', { className: 'd-flex flex-wrap gap-2' }, [
      el(
        'button',
        {
          className: 'btn-nx-primary',
          attrs: { type: 'button' },
          on: { click: () => ctx.navigate('/products/new') },
        },
        [icon('bi-plus-lg'), el('span', { text: 'Add Product' })]
      ),
    ]),
  ]);

  const searchInput = el('input', {
    className: 'nx-input',
    attrs: {
      type: 'search',
      placeholder: 'Search by product name, SKU, or description...',
      value: state.search,
      'aria-label': 'Search products',
    },
  });

  const categorySelect = el('select', { className: 'nx-select', attrs: { 'aria-label': 'Filter by category' } }, [
    el('option', { attrs: { value: '' }, text: 'All Categories' }),
  ]);

  const supplierSelect = el('select', { className: 'nx-select', attrs: { 'aria-label': 'Filter by supplier' } }, [
    el('option', { attrs: { value: '' }, text: 'All Suppliers' }),
  ]);

  const stockSelect = el('select', { className: 'nx-select', attrs: { 'aria-label': 'Filter by stock status' } }, [
    el('option', { attrs: { value: '' }, text: 'All Stock Levels' }),
    el('option', { attrs: { value: 'in-stock' }, text: 'In Stock' }),
    el('option', { attrs: { value: 'low-stock' }, text: 'Low Stock' }),
    el('option', { attrs: { value: 'out-of-stock' }, text: 'Out of Stock' }),
  ]);
  stockSelect.value = state.stockStatus;

  const statusSelect = el('select', { className: 'nx-select', attrs: { 'aria-label': 'Filter by lifecycle status' } }, [
    el('option', { attrs: { value: 'active' }, text: 'Active Only' }),
    el('option', { attrs: { value: 'archived' }, text: 'Archived Only' }),
    el('option', { attrs: { value: 'all' }, text: 'All Statuses' }),
  ]);
  statusSelect.value = state.status;

  const sortSelect = el('select', { className: 'nx-select', attrs: { 'aria-label': 'Sort products' } }, [
    el('option', { attrs: { value: 'createdAt:desc' }, text: 'Newest First' }),
    el('option', { attrs: { value: 'name:asc' }, text: 'Name (A → Z)' }),
    el('option', { attrs: { value: 'name:desc' }, text: 'Name (Z → A)' }),
    el('option', { attrs: { value: 'price:asc' }, text: 'Price (Low → High)' }),
    el('option', { attrs: { value: 'price:desc' }, text: 'Price (High → Low)' }),
    el('option', { attrs: { value: 'quantity:asc' }, text: 'Quantity (Low → High)' }),
    el('option', { attrs: { value: 'quantity:desc' }, text: 'Quantity (High → Low)' }),
  ]);
  sortSelect.value = `${state.sortBy}:${state.order}`;

  const clearBtn = el(
    'button',
    {
      className: 'btn-nx-secondary',
      attrs: { type: 'button' },
      on: {
        click: () => {
          state.page = 1;
          state.search = '';
          state.category = '';
          state.supplier = '';
          state.stockStatus = '';
          state.status = 'active';
          state.sortBy = 'createdAt';
          state.order = 'desc';
          searchInput.value = '';
          categorySelect.value = '';
          supplierSelect.value = '';
          stockSelect.value = '';
          statusSelect.value = 'active';
          sortSelect.value = 'createdAt:desc';
          fetchProducts();
        },
      },
    },
    [icon('bi-x-circle'), el('span', { text: 'Clear' })]
  );

  const filterCard = el('div', { className: 'nx-card mb-3' }, [
    el('div', { className: 'filter-bar' }, [
      el('div', { className: 'filter-search' }, [icon('bi-search'), searchInput]),
      el('div', { attrs: { style: 'min-width:165px;' } }, [categorySelect]),
      el('div', { attrs: { style: 'min-width:165px;' } }, [supplierSelect]),
      el('div', { attrs: { style: 'min-width:145px;' } }, [stockSelect]),
      el('div', { attrs: { style: 'min-width:130px;' } }, [statusSelect]),
      el('div', { attrs: { style: 'min-width:165px;' } }, [sortSelect]),
      clearBtn,
    ]),
  ]);

  const listCard = el('div', { className: 'nx-card' });
  root.append(header, filterCard, listCard);

  const debouncedSearch = debounce((val) => {
    state.search = val.trim();
    state.page = 1;
    fetchProducts();
  }, 300);

  searchInput.addEventListener('input', (e) => debouncedSearch(e.target.value));
  categorySelect.addEventListener('change', (e) => {
    state.category = e.target.value;
    state.page = 1;
    fetchProducts();
  });
  supplierSelect.addEventListener('change', (e) => {
    state.supplier = e.target.value;
    state.page = 1;
    fetchProducts();
  });
  stockSelect.addEventListener('change', (e) => {
    state.stockStatus = e.target.value;
    state.page = 1;
    fetchProducts();
  });
  statusSelect.addEventListener('change', (e) => {
    state.status = e.target.value;
    state.page = 1;
    fetchProducts();
  });
  sortSelect.addEventListener('change', (e) => {
    const [sortBy, order] = e.target.value.split(':');
    state.sortBy = sortBy;
    state.order = order;
    state.page = 1;
    fetchProducts();
  });

  async function loadFilters() {
    try {
      const [catRes, supRes] = await Promise.all([
        categoryService.list({ limit: 100 }),
        supplierService.list({ limit: 100 }),
      ]);
      categories = catRes.data || [];
      suppliers = supRes.data || [];

      categories.forEach((c) => {
        categorySelect.appendChild(el('option', { attrs: { value: c._id }, text: c.name }));
      });
      suppliers.forEach((s) => {
        supplierSelect.appendChild(el('option', { attrs: { value: s._id }, text: s.companyName || s.name }));
      });
      categorySelect.value = state.category;
      supplierSelect.value = state.supplier;
    } catch {
      // Filters optional if initial load fails; product fetch handles main error state
    }
  }

  async function handleDeleteOrArchive(product) {
    const confirmed = await confirmAction({
      title: `Remove ${product.name}?`,
      message:
        'Products with existing transaction history will be safely archived to preserve audit integrity. Products without transactions will be permanently deleted.',
      confirmText: 'Proceed',
      danger: true,
    });
    if (!confirmed) return;

    try {
      const res = await productService.remove(product._id);
      showToast(res.message || 'Product updated', 'success');
      await fetchProducts();
      ctx.refreshLowStockBadge();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function fetchProducts() {
    clear(listCard);
    listCard.appendChild(createSkeletonRows(6, 54));

    const signal = scope.nextSignal();
    try {
      const res = await productService.list(state, signal);
      const products = res.data || [];
      const pagination = res.pagination || { page: 1, limit: state.limit, total: 0, totalPages: 1 };

      clear(listCard);
      if (products.length === 0) {
        listCard.appendChild(
          createEmptyState({
            iconName: 'bi-box-seam',
            title: 'No matching products',
            description: 'Try clearing some search filters or add a new product to your catalog.',
            actionLabel: 'Add Product',
            onAction: () => ctx.navigate('/products/new'),
          })
        );
        return;
      }

      // Desktop Table
      const tbody = el('tbody');
      products.forEach((p) => {
        const badge = getStockBadgeInfo(p.quantity, p.reorderLevel);
        const row = el('tr', {}, [
          el('td', {}, [
            el('div', { className: 'd-flex align-items-center gap-3' }, [
              el('img', {
                className: 'product-thumb',
                attrs: {
                  src: p.imageUrl || '/assets/thumbs/laptops-workstations.svg',
                  alt: p.name,
                },
                on: {
                  error: (ev) => {
                    ev.target.src = '/assets/logo.svg';
                  },
                },
              }),
              el('div', {}, [
                el(
                  'a',
                  {
                    href: `/products/${p._id}`,
                    className: 'fw-semibold d-block',
                    on: {
                      click: (e) => {
                        e.preventDefault();
                        ctx.navigate(`/products/${p._id}`);
                      },
                    },
                  },
                  p.name
                ),
                el('span', { className: 'font-monospace small text-secondary', text: p.sku }),
              ]),
            ]),
          ]),
          el('td', {}, [
            el('span', { className: 'nx-badge nx-badge-neutral', text: p.category?.name || 'Uncategorized' }),
          ]),
          el('td', { className: 'text-secondary small', text: p.supplier?.companyName || p.supplier?.name || '—' }),
          el('td', { className: 'fw-semibold', text: formatCurrency(p.sellingPrice) }),
          el('td', {}, [
            el('div', { className: 'fw-bold', text: `${p.quantity} ${p.unit || 'pcs'}` }),
            el('div', { className: 'small text-muted', text: `Reorder: ${p.reorderLevel}` }),
          ]),
          el('td', {}, [
            el('span', { className: `nx-badge ${badge.badgeClass}` }, [
              icon(badge.icon),
              el('span', { text: badge.label }),
            ]),
            p.status === 'archived'
              ? el('span', { className: 'nx-badge nx-badge-neutral ms-1', text: 'Archived' })
              : null,
          ]),
          el('td', {}, [
            el('div', { className: 'd-flex gap-1' }, [
              el(
                'button',
                {
                  className: 'btn-icon',
                  attrs: { type: 'button', title: 'View Details', 'aria-label': `View ${p.name}` },
                  on: { click: () => ctx.navigate(`/products/${p._id}`) },
                },
                [icon('bi-eye')]
              ),
              el(
                'button',
                {
                  className: 'btn-icon',
                  attrs: { type: 'button', title: 'Edit Product', 'aria-label': `Edit ${p.name}` },
                  on: { click: () => ctx.navigate(`/products/${p._id}/edit`) },
                },
                [icon('bi-pencil')]
              ),
              el(
                'button',
                {
                  className: 'btn-icon',
                  attrs: { type: 'button', title: 'Stock In', 'aria-label': `Stock in ${p.name}` },
                  on: { click: () => ctx.navigate(`/stock-in?product=${p._id}`) },
                },
                [icon('bi-box-arrow-in-down')]
              ),
              el(
                'button',
                {
                  className: 'btn-icon text-danger',
                  attrs: { type: 'button', title: 'Delete or Archive', 'aria-label': `Delete ${p.name}` },
                  on: { click: () => handleDeleteOrArchive(p) },
                },
                [icon('bi-trash')]
              ),
            ]),
          ]),
        ]);
        tbody.appendChild(row);
      });

      const desktopWrap = el('div', { className: 'nx-table-wrap desktop-table-only' }, [
        el('table', { className: 'nx-table' }, [
          el('thead', {}, [
            el('tr', {}, [
              el('th', { text: 'Product' }),
              el('th', { text: 'Category' }),
              el('th', { text: 'Supplier' }),
              el('th', { text: 'Selling Price' }),
              el('th', { text: 'Stock' }),
              el('th', { text: 'Availability' }),
              el('th', { text: 'Actions' }),
            ]),
          ]),
          tbody,
        ]),
      ]);

      // Mobile Adaptive Card List
      const mobileList = el('div', { className: 'mobile-card-list' });
      products.forEach((p) => {
        const badge = getStockBadgeInfo(p.quantity, p.reorderLevel);
        mobileList.appendChild(
          el('div', { className: 'mobile-product-card' }, [
            el('div', { className: 'd-flex justify-content-between align-items-start gap-2 mb-2' }, [
              el('div', {}, [
                el('div', { className: 'fw-bold', text: p.name }),
                el('div', { className: 'font-monospace small text-secondary', text: p.sku }),
              ]),
              el('span', { className: `nx-badge ${badge.badgeClass}`, text: badge.label }),
            ]),
            el('div', { className: 'd-flex justify-content-between small text-secondary mb-3' }, [
              el('span', { text: `${p.category?.name || 'Uncategorized'} • ${p.quantity} ${p.unit || 'pcs'}` }),
              el('span', { className: 'fw-bold text-primary', text: formatCurrency(p.sellingPrice) }),
            ]),
            el('div', { className: 'd-flex flex-wrap gap-2' }, [
              el(
                'button',
                {
                  className: 'btn-nx-secondary btn-sm flex-grow-1',
                  attrs: { type: 'button' },
                  on: { click: () => ctx.navigate(`/products/${p._id}`) },
                },
                [el('span', { text: 'Details' })]
              ),
              el(
                'button',
                {
                  className: 'btn-nx-secondary btn-sm flex-grow-1',
                  attrs: { type: 'button' },
                  on: { click: () => ctx.navigate(`/products/${p._id}/edit`) },
                },
                [el('span', { text: 'Edit' })]
              ),
              el(
                'button',
                {
                  className: 'btn-nx-danger btn-sm',
                  attrs: { type: 'button' },
                  on: { click: () => handleDeleteOrArchive(p) },
                },
                [icon('bi-trash')]
              ),
            ]),
          ])
        );
      });

      listCard.append(
        desktopWrap,
        mobileList,
        renderPagination(pagination, (nextPage) => {
          state.page = nextPage;
          fetchProducts();
        })
      );
    } catch (err) {
      if (err.isAborted) return;
      clear(listCard);
      listCard.appendChild(
        createErrorState({
          title: 'Failed to load products',
          message: err.message,
          onRetry: fetchProducts,
        })
      );
    }
  }

  await loadFilters();
  await fetchProducts();

  return () => scope.abort();
}
