import { transactionService } from '../services/transactionService.js';
import { productService } from '../services/productService.js';
import { createAbortScope } from '../services/api.js';
import { el, clear, icon, createSkeletonRows, createEmptyState, createErrorState } from '../utils/dom.js';
import { formatCurrency, formatDateTime, debounce } from '../utils/formatters.js';
import { renderPagination } from '../components/pagination.js';
import { openModal, closeModal } from '../components/modal.js';
import { showToast } from '../components/toast.js';

export async function renderTransactionsPage(container, ctx) {
  const scope = createAbortScope();
  const state = {
    page: 1,
    limit: 15,
    search: '',
    type: '',
    product: '',
    startDate: '',
    endDate: '',
  };

  clear(container);
  const root = el('div', { className: 'page-enter' });
  container.appendChild(root);

  const header = el('div', { className: 'nx-card mb-3 d-flex flex-wrap align-items-center justify-content-between gap-2' }, [
    el('div', {}, [
      el('h2', { className: 'h4 mb-1 fw-bold', text: 'Transaction History' }),
      el('p', {
        className: 'text-secondary small mb-0',
        text: 'Append-only audit trail of all inventory inbound and outbound movements.',
      }),
    ]),
    el('div', { className: 'd-flex gap-2' }, [
      el('button', {
        className: 'btn-nx-primary',
        attrs: { type: 'button' },
        on: { click: () => ctx.navigate('/stock-in') },
      }, [icon('bi-box-arrow-in-down'), el('span', { text: 'Stock In' })]),
      el('button', {
        className: 'btn-nx-secondary',
        attrs: { type: 'button' },
        on: { click: () => ctx.navigate('/stock-out') },
      }, [icon('bi-box-arrow-up'), el('span', { text: 'Stock Out' })]),
    ]),
  ]);

  const searchInput = el('input', {
    className: 'nx-input',
    attrs: { type: 'search', placeholder: 'Search reference, product, SKU, or reason...', 'aria-label': 'Search transactions' },
  });
  const typeSelect = el('select', { className: 'nx-select', attrs: { 'aria-label': 'Filter transaction type' } }, [
    el('option', { attrs: { value: '' }, text: 'All Types' }),
    el('option', { attrs: { value: 'STOCK_IN' }, text: 'Stock In' }),
    el('option', { attrs: { value: 'STOCK_OUT' }, text: 'Stock Out' }),
  ]);
  const productSelect = el('select', { className: 'nx-select', attrs: { 'aria-label': 'Filter by product' } }, [
    el('option', { attrs: { value: '' }, text: 'All Products' }),
  ]);
  const startInput = el('input', { className: 'nx-input', attrs: { type: 'date', 'aria-label': 'Start date' } });
  const endInput = el('input', { className: 'nx-input', attrs: { type: 'date', 'aria-label': 'End date' } });

  const filterCard = el('div', { className: 'nx-card mb-3' }, [
    el('div', { className: 'filter-bar mb-0' }, [
      el('div', { className: 'filter-search' }, [icon('bi-search'), searchInput]),
      el('div', { attrs: { style: 'min-width:130px;' } }, [typeSelect]),
      el('div', { attrs: { style: 'min-width:170px;' } }, [productSelect]),
      el('div', { attrs: { style: 'min-width:140px;' } }, [startInput]),
      el('div', { attrs: { style: 'min-width:140px;' } }, [endInput]),
      el(
        'button',
        {
          className: 'btn-nx-secondary',
          attrs: { type: 'button' },
          on: {
            click: () => {
              state.page = 1;
              state.search = '';
              state.type = '';
              state.product = '';
              state.startDate = '';
              state.endDate = '';
              searchInput.value = '';
              typeSelect.value = '';
              productSelect.value = '';
              startInput.value = '';
              endInput.value = '';
              loadTransactions();
            },
          },
        },
        [el('span', { text: 'Reset' })]
      ),
    ]),
  ]);

  const tableCard = el('div', { className: 'nx-card' });
  root.append(header, filterCard, tableCard);

  searchInput.addEventListener(
    'input',
    debounce((e) => {
      state.search = e.target.value.trim();
      state.page = 1;
      loadTransactions();
    }, 280)
  );
  typeSelect.addEventListener('change', (e) => {
    state.type = e.target.value;
    state.page = 1;
    loadTransactions();
  });
  productSelect.addEventListener('change', (e) => {
    state.product = e.target.value;
    state.page = 1;
    loadTransactions();
  });
  startInput.addEventListener('change', (e) => {
    state.startDate = e.target.value;
    state.page = 1;
    loadTransactions();
  });
  endInput.addEventListener('change', (e) => {
    state.endDate = e.target.value;
    state.page = 1;
    loadTransactions();
  });

  async function loadProductOptions() {
    try {
      const res = await productService.list({ status: 'all', limit: 100, sortBy: 'name', order: 'asc' });
      (res.data || []).forEach((p) => {
        productSelect.appendChild(el('option', { attrs: { value: p._id }, text: `${p.name} (${p.sku})` }));
      });
    } catch {
      // Optional filter dropdown
    }
  }

  async function viewTransactionModal(id) {
    try {
      const res = await transactionService.getById(id);
      const tx = res.data;
      const body = el('div', { className: 'small' }, [
        el('div', { className: 'mb-2', text: `Reference: ${tx.reference}` }),
        el('div', { className: 'mb-2', text: `Type: ${tx.type}` }),
        el('div', { className: 'mb-2', text: `Product: ${tx.product?.name || 'N/A'} (${tx.product?.sku || ''})` }),
        el('div', { className: 'mb-2', text: `Quantity Moved: ${tx.quantity}` }),
        el('div', { className: 'mb-2', text: `Stock Balance: ${tx.previousStock} → ${tx.updatedStock}` }),
        tx.unitCost !== null && tx.unitCost !== undefined
          ? el('div', { className: 'mb-2', text: `Unit Cost: ${formatCurrency(tx.unitCost)}` })
          : null,
        el('div', { className: 'mb-2', text: `Reason: ${tx.reason}` }),
        el('div', { className: 'mb-2', text: `Notes: ${tx.notes || 'None'}` }),
        el('div', { className: 'text-secondary', text: `Date: ${formatDateTime(tx.transactionDate)}` }),
      ]);
      openModal({
        title: `Audit Record ${tx.reference}`,
        bodyNode: body,
        footerNodes: [
          el('button', { className: 'btn-nx-secondary', attrs: { type: 'button' }, text: 'Close', on: { click: closeModal } }),
        ],
      });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function loadTransactions() {
    clear(tableCard);
    tableCard.appendChild(createSkeletonRows(6, 48));
    const signal = scope.nextSignal();

    try {
      const res = await transactionService.list(state, signal);
      const items = res.data || [];
      const pagination = res.pagination || { page: 1, limit: state.limit, total: 0, totalPages: 1 };

      clear(tableCard);
      if (items.length === 0) {
        tableCard.appendChild(
          createEmptyState({
            iconName: 'bi-arrow-left-right',
            title: 'No matching transactions',
            description: 'No stock movements match your current filter selection.',
          })
        );
        return;
      }

      const tbody = el('tbody');
      items.forEach((tx) => {
        const isIn = tx.type === 'STOCK_IN';
        tbody.appendChild(
          el('tr', {}, [
            el('td', { className: 'font-monospace small fw-semibold', text: tx.reference }),
            el('td', {}, [
              el('div', { className: 'fw-semibold', text: tx.product?.name || 'Unknown' }),
              el('div', { className: 'font-monospace small text-secondary', text: tx.product?.sku || '' }),
            ]),
            el('td', {}, [
              el('span', { className: `nx-badge ${isIn ? 'nx-badge-success' : 'nx-badge-warning'}` }, [
                icon(isIn ? 'bi-arrow-down-left' : 'bi-arrow-up-right'),
                el('span', { text: isIn ? 'STOCK IN' : 'STOCK OUT' }),
              ]),
            ]),
            el('td', { className: 'fw-bold', text: `${isIn ? '+' : '-'}${tx.quantity}` }),
            el('td', { className: 'text-secondary', text: `${tx.previousStock} → ${tx.updatedStock}` }),
            el('td', { className: 'small', text: tx.reason }),
            el('td', { className: 'small text-secondary', text: formatDateTime(tx.transactionDate) }),
            el('td', {}, [
              el('button', {
                className: 'btn-icon',
                attrs: { type: 'button', title: 'Inspect transaction', 'aria-label': `Inspect ${tx.reference}` },
                on: { click: () => viewTransactionModal(tx._id) },
              }, [icon('bi-eye')]),
            ]),
          ])
        );
      });

      tableCard.append(
        el('div', { className: 'nx-table-wrap' }, [
          el('table', { className: 'nx-table' }, [
            el('thead', {}, [
              el('tr', {}, [
                el('th', { text: 'Reference' }),
                el('th', { text: 'Product' }),
                el('th', { text: 'Type' }),
                el('th', { text: 'Qty' }),
                el('th', { text: 'Balance' }),
                el('th', { text: 'Reason' }),
                el('th', { text: 'Date' }),
                el('th', { text: 'Audit' }),
              ]),
            ]),
            tbody,
          ]),
        ]),
        renderPagination(pagination, (nextPage) => {
          state.page = nextPage;
          loadTransactions();
        })
      );
    } catch (err) {
      if (err.isAborted) return;
      clear(tableCard);
      tableCard.appendChild(
        createErrorState({
          title: 'Unable to load transactions',
          message: err.message,
          onRetry: loadTransactions,
        })
      );
    }
  }

  await loadProductOptions();
  await loadTransactions();
  return () => scope.abort();
}
