import { productService } from '../services/productService.js';
import { el, clear, icon, createSkeletonRows, createErrorState } from '../utils/dom.js';
import { formatCurrency, formatDateTime, getStockBadgeInfo } from '../utils/formatters.js';
import { confirmAction } from '../components/modal.js';
import { showToast } from '../components/toast.js';

export async function renderProductDetailPage(container, ctx, { productId }) {
  clear(container);
  const root = el('div', { className: 'page-enter' });
  container.appendChild(root);

  async function loadDetails() {
    clear(root);
    root.appendChild(createSkeletonRows(5, 58));

    try {
      const res = await productService.getById(productId);
      const { product, recentTransactions = [], transactionCount = 0 } = res.data;
      const badge = getStockBadgeInfo(product.quantity, product.reorderLevel);
      const margin = product.sellingPrice - product.purchasePrice;
      const marginPct =
        product.sellingPrice > 0 ? ((margin / product.sellingPrice) * 100).toFixed(1) : '0.0';

      clear(root);

      const topBar = el('div', { className: 'd-flex flex-wrap align-items-center justify-content-between gap-2 mb-3' }, [
        el(
          'button',
          {
            className: 'btn-nx-secondary',
            attrs: { type: 'button' },
            on: { click: () => ctx.navigate('/products') },
          },
          [icon('bi-arrow-left'), el('span', { text: 'Back to Products' })]
        ),
        el('div', { className: 'd-flex flex-wrap gap-2' }, [
          el(
            'button',
            {
              className: 'btn-nx-primary',
              attrs: { type: 'button' },
              on: { click: () => ctx.navigate(`/stock-in?product=${product._id}`) },
            },
            [icon('bi-box-arrow-in-down'), el('span', { text: 'Stock In' })]
          ),
          el(
            'button',
            {
              className: 'btn-nx-secondary',
              attrs: { type: 'button' },
              on: { click: () => ctx.navigate(`/stock-out?product=${product._id}`) },
            },
            [icon('bi-box-arrow-up'), el('span', { text: 'Stock Out' })]
          ),
          el(
            'button',
            {
              className: 'btn-nx-secondary',
              attrs: { type: 'button' },
              on: { click: () => ctx.navigate(`/products/${product._id}/edit`) },
            },
            [icon('bi-pencil'), el('span', { text: 'Edit' })]
          ),
          el(
            'button',
            {
              className: 'btn-nx-danger',
              attrs: { type: 'button' },
              on: {
                click: async () => {
                  const ok = await confirmAction({
                    title: `Archive or Delete ${product.name}?`,
                    message:
                      transactionCount > 0
                        ? `This product has ${transactionCount} audit transactions and will be archived safely.`
                        : 'This product has no transactions and will be permanently deleted.',
                    confirmText: transactionCount > 0 ? 'Archive Product' : 'Delete Product',
                  });
                  if (!ok) return;
                  try {
                    const delRes = await productService.remove(product._id);
                    showToast(delRes.message, 'success');
                    ctx.refreshLowStockBadge();
                    ctx.navigate('/products');
                  } catch (err) {
                    showToast(err.message, 'error');
                  }
                },
              },
            },
            [icon('bi-trash'), el('span', { text: transactionCount > 0 ? 'Archive' : 'Delete' })]
          ),
        ]),
      ]);

      const overviewCard = el('div', { className: 'nx-card mb-3' }, [
        el('div', { className: 'row g-4 align-items-center' }, [
          el('div', { className: 'col-12 col-md-auto text-center' }, [
            el('img', {
              className: 'product-thumb',
              attrs: {
                style: 'width:112px;height:112px;border-radius:16px;',
                src: product.imageUrl || '/assets/logo.svg',
                alt: product.name,
              },
              on: {
                error: (ev) => {
                  ev.target.src = '/assets/logo.svg';
                },
              },
            }),
          ]),
          el('div', { className: 'col-12 col-md' }, [
            el('div', { className: 'd-flex flex-wrap align-items-center gap-2 mb-2' }, [
              el('span', { className: 'font-monospace small nx-badge nx-badge-neutral', text: product.sku }),
              el('span', { className: `nx-badge ${badge.badgeClass}` }, [icon(badge.icon), el('span', { text: badge.label })]),
              el('span', {
                className: `nx-badge ${product.status === 'active' ? 'nx-badge-info' : 'nx-badge-neutral'}`,
                text: product.status === 'active' ? 'Active SKU' : 'Archived',
              }),
            ]),
            el('h2', { className: 'h3 fw-bold mb-1', text: product.name }),
            el('p', { className: 'text-secondary mb-3', text: product.description || 'No description provided.' }),
            el('div', { className: 'row g-3' }, [
              el('div', { className: 'col-6 col-sm-3' }, [
                el('div', { className: 'small text-muted', text: 'Current Stock' }),
                el('div', { className: 'h5 fw-bold mb-0', text: `${product.quantity} ${product.unit || 'pcs'}` }),
              ]),
              el('div', { className: 'col-6 col-sm-3' }, [
                el('div', { className: 'small text-muted', text: 'Reorder Level' }),
                el('div', { className: 'h5 fw-bold mb-0', text: String(product.reorderLevel) }),
              ]),
              el('div', { className: 'col-6 col-sm-3' }, [
                el('div', { className: 'small text-muted', text: 'Purchase / Selling' }),
                el('div', {
                  className: 'fw-bold',
                  text: `${formatCurrency(product.purchasePrice)} / ${formatCurrency(product.sellingPrice)}`,
                }),
              ]),
              el('div', { className: 'col-6 col-sm-3' }, [
                el('div', { className: 'small text-muted', text: 'Unit Margin' }),
                el('div', { className: 'fw-bold text-success', text: `${formatCurrency(margin)} (${marginPct}%)` }),
              ]),
            ]),
          ]),
        ]),
      ]);

      const metaRow = el('div', { className: 'row g-3 mb-3' }, [
        el('div', { className: 'col-12 col-md-6' }, [
          el('div', { className: 'nx-card h-100' }, [
            el('h3', { className: 'nx-card-title mb-2', text: 'Category Assignment' }),
            el('div', { className: 'fw-semibold', text: product.category?.name || 'Uncategorized' }),
            el('p', { className: 'small text-secondary mb-0', text: product.category?.description || '' }),
          ]),
        ]),
        el('div', { className: 'col-12 col-md-6' }, [
          el('div', { className: 'nx-card h-100' }, [
            el('h3', { className: 'nx-card-title mb-2', text: 'Supplier Information' }),
            el('div', { className: 'fw-semibold', text: product.supplier?.companyName || product.supplier?.name || '—' }),
            el('div', {
              className: 'small text-secondary',
              text: `${product.supplier?.contactPerson || ''} • ${product.supplier?.email || ''} • ${product.supplier?.city || ''}`,
            }),
          ]),
        ]),
      ]);

      const txCard = el('div', { className: 'nx-card' }, [
        el('div', { className: 'nx-card-header' }, [
          el('div', {}, [
            el('h3', { className: 'nx-card-title', text: 'Product Stock Ledger' }),
            el('p', { className: 'nx-card-subtitle', text: `${transactionCount} total audit transaction(s)` }),
          ]),
        ]),
      ]);

      if (recentTransactions.length === 0) {
        txCard.appendChild(el('p', { className: 'text-secondary small mb-0', text: 'No stock movements recorded for this product yet.' }));
      } else {
        const tbody = el('tbody');
        recentTransactions.forEach((tx) => {
          const isIn = tx.type === 'STOCK_IN';
          tbody.appendChild(
            el('tr', {}, [
              el('td', { className: 'font-monospace small fw-semibold', text: tx.reference }),
              el('td', {}, [
                el('span', {
                  className: `nx-badge ${isIn ? 'nx-badge-success' : 'nx-badge-warning'}`,
                  text: isIn ? 'STOCK IN' : 'STOCK OUT',
                }),
              ]),
              el('td', { className: 'fw-bold', text: `${isIn ? '+' : '-'}${tx.quantity}` }),
              el('td', { className: 'text-secondary', text: `${tx.previousStock} → ${tx.updatedStock}` }),
              el('td', { className: 'small', text: tx.reason }),
              el('td', { className: 'small text-secondary', text: formatDateTime(tx.transactionDate) }),
            ])
          );
        });

        txCard.appendChild(
          el('div', { className: 'nx-table-wrap' }, [
            el('table', { className: 'nx-table' }, [
              el('thead', {}, [
                el('tr', {}, [
                  el('th', { text: 'Reference' }),
                  el('th', { text: 'Type' }),
                  el('th', { text: 'Quantity' }),
                  el('th', { text: 'Balance Change' }),
                  el('th', { text: 'Reason' }),
                  el('th', { text: 'Timestamp' }),
                ]),
              ]),
              tbody,
            ]),
          ])
        );
      }

      root.append(topBar, overviewCard, metaRow, txCard);
    } catch (err) {
      clear(root);
      root.appendChild(
        createErrorState({
          title: 'Product details unavailable',
          message: err.message,
          onRetry: loadDetails,
        })
      );
    }
  }

  await loadDetails();
}
