import { productService } from '../services/productService.js';
import { transactionService, generateIdempotencyKey } from '../services/transactionService.js';
import { el, clear, icon, createSkeletonRows, createErrorState } from '../utils/dom.js';
import { formatCurrency, formatDateTime } from '../utils/formatters.js';
import { validateStockMovementForm, applyFormErrors, mapServerErrorsToFields } from '../utils/validators.js';
import { showToast } from '../components/toast.js';

export async function renderStockMovementPage(container, ctx, { mode = 'STOCK_IN' } = {}) {
  const isIn = mode === 'STOCK_IN';
  const urlParams = new URLSearchParams(window.location.search);
  const preselectedId = urlParams.get('product') || '';

  clear(container);
  const root = el('div', { className: 'page-enter' });
  container.appendChild(root);

  root.appendChild(createSkeletonRows(4, 62));

  let products = [];
  let currentIdempotencyKey = generateIdempotencyKey(isIn ? 'in' : 'out');

  async function init() {
    try {
      const res = await productService.list({ status: 'active', limit: 100, sortBy: 'name', order: 'asc' });
      products = res.data || [];
      renderForm();
    } catch (err) {
      clear(root);
      root.appendChild(
        createErrorState({
          title: 'Unable to load active products',
          message: err.message,
          onRetry: init,
        })
      );
    }
  }

  function renderForm() {
    clear(root);

    const header = el('div', { className: 'nx-card mb-3 d-flex flex-wrap align-items-center justify-content-between gap-2' }, [
      el('div', {}, [
        el('div', { className: `nx-badge ${isIn ? 'nx-badge-success' : 'nx-badge-warning'} mb-2` }, [
          icon(isIn ? 'bi-box-arrow-in-down' : 'bi-box-arrow-up'),
          el('span', { text: isIn ? 'Inbound Inventory Receipt' : 'Outbound Inventory Dispatch' }),
        ]),
        el('h2', { className: 'h4 mb-1 fw-bold', text: isIn ? 'Stock In' : 'Stock Out' }),
        el('p', {
          className: 'text-secondary small mb-0',
          text: isIn
            ? 'Receive inventory atomically with unit cost tracking and idempotent duplicate protection.'
            : 'Dispatch or consume stock with atomic oversell prevention and audit trail logging.',
        }),
      ]),
      el(
        'button',
        {
          className: 'btn-nx-secondary',
          attrs: { type: 'button' },
          on: { click: () => ctx.navigate('/transactions') },
        },
        [icon('bi-clock-history'), el('span', { text: 'Transaction History' })]
      ),
    ]);

    const form = el('form', { className: 'nx-card', attrs: { novalidate: true } });

    const productSelect = el('select', { id: 'stk-product', className: 'nx-select', attrs: { name: 'product', required: true } }, [
      el('option', { attrs: { value: '' }, text: 'Select a product...' }),
      ...products.map((p) =>
        el('option', {
          attrs: { value: p._id },
          text: `${p.name} (${p.sku}) — Available: ${p.quantity} ${p.unit || 'pcs'}`,
        })
      ),
    ]);
    if (preselectedId && products.some((p) => p._id === preselectedId)) {
      productSelect.value = preselectedId;
    }

    const quantityInput = el('input', {
      id: 'stk-quantity',
      className: 'nx-input',
      attrs: { name: 'quantity', type: 'number', min: '1', step: '1', required: true, placeholder: 'Enter units' },
    });

    const unitCostInput = el('input', {
      id: 'stk-unitCost',
      className: 'nx-input',
      attrs: { name: 'unitCost', type: 'number', min: '0', step: '0.01', placeholder: 'Optional override ($)' },
    });

    const reasonInput = el('input', {
      id: 'stk-reason',
      className: 'nx-input',
      attrs: {
        name: 'reason',
        type: 'text',
        required: true,
        placeholder: isIn ? 'e.g. Supplier Purchase Order #PO-204' : 'e.g. Customer Order Fulfillment #ORD-910',
      },
    });

    const notesInput = el('textarea', {
      id: 'stk-notes',
      className: 'nx-textarea',
      attrs: { name: 'notes', rows: '2', placeholder: 'Optional warehouse bay, courier, or audit notes...' },
    });

    const prevValEl = el('div', { className: 'h4 fw-bold mb-0', text: '—' });
    const deltaValEl = el('div', { className: `h4 fw-bold mb-0 ${isIn ? 'text-success' : 'text-warning'}`, text: '0' });
    const nextValEl = el('div', { className: 'h4 fw-bold mb-0', text: '—' });
    const previewMetaEl = el('div', { className: 'small text-secondary mt-2 text-center', text: 'Select a product and enter quantity to preview balance impact.' });

    const previewBox = el('div', { className: 'stock-preview-box mt-3' }, [
      el('div', { className: 'stock-delta-grid' }, [
        el('div', {}, [el('div', { className: 'small text-muted', text: 'Current Stock' }), prevValEl]),
        el('div', {}, [el('div', { className: 'small text-muted', text: isIn ? 'Inbound (+)' : 'Outbound (-)' }), deltaValEl]),
        el('div', {}, [el('div', { className: 'small text-muted', text: 'Projected Stock' }), nextValEl]),
      ]),
      previewMetaEl,
    ]);

    function getSelectedProduct() {
      return products.find((p) => p._id === productSelect.value) || null;
    }

    function updatePreview() {
      const prod = getSelectedProduct();
      const qty = parseInt(quantityInput.value, 10) || 0;

      if (!prod) {
        prevValEl.textContent = '—';
        deltaValEl.textContent = qty ? `${isIn ? '+' : '-'}${qty}` : '0';
        nextValEl.textContent = '—';
        previewMetaEl.textContent = 'Select a product to preview available inventory.';
        return;
      }

      if (isIn && !unitCostInput.value) {
        unitCostInput.placeholder = `Default: ${formatCurrency(prod.purchasePrice)}`;
      }

      prevValEl.textContent = `${prod.quantity} ${prod.unit || 'pcs'}`;
      deltaValEl.textContent = `${isIn ? '+' : '-'}${qty}`;
      const projected = isIn ? prod.quantity + qty : prod.quantity - qty;
      nextValEl.textContent = `${projected} ${prod.unit || 'pcs'}`;
      nextValEl.className = `h4 fw-bold mb-0 ${projected < 0 ? 'text-danger' : projected <= prod.reorderLevel ? 'text-warning' : 'text-success'}`;

      if (!isIn && qty > prod.quantity) {
        previewMetaEl.textContent = `Warning: Requested quantity (${qty}) exceeds available stock (${prod.quantity}).`;
      } else if (projected <= prod.reorderLevel) {
        previewMetaEl.textContent = `Note: Resulting stock will be at or below reorder level (${prod.reorderLevel}).`;
      } else {
        previewMetaEl.textContent = `Healthy inventory threshold (Reorder level: ${prod.reorderLevel}).`;
      }
    }

    productSelect.addEventListener('change', () => {
      currentIdempotencyKey = generateIdempotencyKey(isIn ? 'in' : 'out');
      updatePreview();
    });
    quantityInput.addEventListener('input', () => {
      currentIdempotencyKey = generateIdempotencyKey(isIn ? 'in' : 'out');
      updatePreview();
    });

    const receiptCard = el('div', { className: 'mt-3' });

    const submitBtn = el(
      'button',
      { className: 'btn-nx-primary', attrs: { type: 'submit' } },
      [icon(isIn ? 'bi-check2-circle' : 'bi-box-arrow-up'), el('span', { text: isIn ? 'Confirm Stock In' : 'Confirm Stock Out' })]
    );

    const fieldsGrid = el('div', { className: 'row g-3' }, [
      el('div', { className: 'col-12 col-md-6' }, [
        el('label', { className: 'nx-form-label', attrs: { for: 'stk-product' }, text: 'Product *' }),
        productSelect,
        el('div', { className: 'nx-field-error', attrs: { 'data-error-for': 'product' } }),
      ]),
      el('div', { className: isIn ? 'col-12 col-md-3' : 'col-12 col-md-6' }, [
        el('label', { className: 'nx-form-label', attrs: { for: 'stk-quantity' }, text: 'Quantity *' }),
        quantityInput,
        el('div', { className: 'nx-field-error', attrs: { 'data-error-for': 'quantity' } }),
      ]),
      isIn
        ? el('div', { className: 'col-12 col-md-3' }, [
            el('label', { className: 'nx-form-label', attrs: { for: 'stk-unitCost' }, text: 'Unit Cost ($)' }),
            unitCostInput,
            el('div', { className: 'nx-field-error', attrs: { 'data-error-for': 'unitCost' } }),
          ])
        : null,
      el('div', { className: 'col-12' }, [
        el('label', { className: 'nx-form-label', attrs: { for: 'stk-reason' }, text: 'Reason *' }),
        reasonInput,
        el('div', { className: 'nx-field-error', attrs: { 'data-error-for': 'reason' } }),
      ]),
      el('div', { className: 'col-12' }, [
        el('label', { className: 'nx-form-label', attrs: { for: 'stk-notes' }, text: 'Notes' }),
        notesInput,
        el('div', { className: 'nx-field-error', attrs: { 'data-error-for': 'notes' } }),
      ]),
    ]);

    form.append(
      fieldsGrid,
      previewBox,
      el('div', { className: 'd-flex justify-content-end gap-2 mt-4' }, [submitBtn])
    );

    let submitting = false;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submitting) return;

      const selected = getSelectedProduct();
      const values = {
        product: productSelect.value,
        quantity: quantityInput.value === '' ? '' : Number(quantityInput.value),
        reason: reasonInput.value.trim(),
        notes: notesInput.value.trim(),
      };
      if (isIn && unitCostInput.value !== '') {
        values.unitCost = Number(unitCostInput.value);
      }

      const errs = validateStockMovementForm(values, {
        mode,
        availableStock: selected?.quantity || 0,
      });
      applyFormErrors(form, errs);
      if (Object.keys(errs).length > 0) {
        showToast('Please correct the form validation errors.', 'warning');
        return;
      }

      submitting = true;
      submitBtn.disabled = true;

      try {
        const res = isIn
          ? await transactionService.stockIn(values, currentIdempotencyKey)
          : await transactionService.stockOut(values, currentIdempotencyKey);

        const tx = res.data;
        showToast(res.message || 'Transaction committed', 'success');

        // Refresh product balance locally from server-confirmed response and rotate key
        if (selected && tx?.updatedStock !== undefined) {
          selected.quantity = tx.updatedStock;
          const opt = productSelect.querySelector(`option[value="${selected._id}"]`);
          if (opt) {
            opt.textContent = `${selected.name} (${selected.sku}) — Available: ${selected.quantity} ${selected.unit || 'pcs'}`;
          }
        }

        currentIdempotencyKey = generateIdempotencyKey(isIn ? 'in' : 'out');
        quantityInput.value = '';
        reasonInput.value = '';
        notesInput.value = '';
        if (isIn) unitCostInput.value = '';
        updatePreview();
        ctx.refreshLowStockBadge();

        clear(receiptCard);
        receiptCard.appendChild(
          el('div', { className: 'nx-card border-success' }, [
            el('div', { className: 'd-flex flex-wrap align-items-center justify-content-between gap-2 mb-2' }, [
              el('span', { className: 'nx-badge nx-badge-success', text: 'Server-Confirmed Audit Receipt' }),
              el('span', { className: 'font-monospace small text-secondary', text: tx.reference }),
            ]),
            el('div', { className: 'small' }, [
              el('div', { text: `Product: ${tx.product?.name || selected?.name} (${tx.product?.sku || selected?.sku})` }),
              el('div', { text: `Balance Update: ${tx.previousStock} → ${tx.updatedStock} (${isIn ? '+' : '-'}${tx.quantity})` }),
              el('div', { className: 'text-secondary', text: `Timestamp: ${formatDateTime(tx.transactionDate)}` }),
            ]),
          ])
        );
      } catch (err) {
        applyFormErrors(form, mapServerErrorsToFields(err));
        showToast(err.message, 'error');
      } finally {
        submitting = false;
        submitBtn.disabled = false;
      }
    });

    root.append(header, form, receiptCard);
    updatePreview();
  }

  await init();
}
