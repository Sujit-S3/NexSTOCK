import { productService } from '../services/productService.js';
import { categoryService } from '../services/categoryService.js';
import { supplierService } from '../services/supplierService.js';
import { el, clear, icon, createSkeletonRows, createErrorState } from '../utils/dom.js';
import { validateProductForm, applyFormErrors, mapServerErrorsToFields } from '../utils/validators.js';
import { showToast } from '../components/toast.js';

export async function renderProductFormPage(container, ctx, { productId = null } = {}) {
  const isEdit = Boolean(productId);
  clear(container);

  const root = el('div', { className: 'page-enter' });
  container.appendChild(root);

  root.appendChild(createSkeletonRows(5, 52));

  try {
    const [catRes, supRes, prodRes] = await Promise.all([
      categoryService.list({ limit: 100 }),
      supplierService.list({ limit: 100 }),
      isEdit ? productService.getById(productId) : Promise.resolve(null),
    ]);

    const categories = catRes.data || [];
    const suppliers = supRes.data || [];
    const existing = prodRes?.data?.product || null;

    clear(root);

    const form = el('form', { className: 'nx-card', attrs: { novalidate: true } });

    const field = (name, label, inputNode, colClass = 'col-12 col-md-6') =>
      el('div', { className: colClass }, [
        el('label', { className: 'nx-form-label', attrs: { for: `prod-${name}` }, text: label }),
        inputNode,
        el('div', { className: 'nx-field-error', attrs: { 'data-error-for': name } }),
      ]);

    const nameInput = el('input', {
      id: 'prod-name',
      className: 'nx-input',
      attrs: { name: 'name', type: 'text', required: true, value: existing?.name || '', placeholder: 'e.g. ProBook Ultra 14' },
    });

    const skuInput = el('input', {
      id: 'prod-sku',
      className: 'nx-input font-monospace',
      attrs: { name: 'sku', type: 'text', required: true, value: existing?.sku || '', placeholder: 'e.g. NX-LAP-099' },
    });

    const catSelect = el('select', { id: 'prod-category', className: 'nx-select', attrs: { name: 'category', required: true } }, [
      el('option', { attrs: { value: '' }, text: 'Select a category...' }),
      ...categories.map((c) => el('option', { attrs: { value: c._id }, text: c.name })),
    ]);
    if (existing?.category?._id) catSelect.value = existing.category._id;

    const supSelect = el('select', { id: 'prod-supplier', className: 'nx-select', attrs: { name: 'supplier', required: true } }, [
      el('option', { attrs: { value: '' }, text: 'Select a supplier...' }),
      ...suppliers.map((s) => el('option', { attrs: { value: s._id }, text: s.companyName || s.name })),
    ]);
    if (existing?.supplier?._id) supSelect.value = existing.supplier._id;

    const purchaseInput = el('input', {
      id: 'prod-purchasePrice',
      className: 'nx-input',
      attrs: { name: 'purchasePrice', type: 'number', step: '0.01', min: '0', required: true, value: existing ? existing.purchasePrice : '' },
    });

    const sellingInput = el('input', {
      id: 'prod-sellingPrice',
      className: 'nx-input',
      attrs: { name: 'sellingPrice', type: 'number', step: '0.01', min: '0', required: true, value: existing ? existing.sellingPrice : '' },
    });

    const quantityInput = el('input', {
      id: 'prod-quantity',
      className: 'nx-input',
      attrs: {
        name: 'quantity',
        type: 'number',
        min: '0',
        step: '1',
        value: existing ? existing.quantity : 0,
        disabled: isEdit,
      },
    });

    const reorderInput = el('input', {
      id: 'prod-reorderLevel',
      className: 'nx-input',
      attrs: { name: 'reorderLevel', type: 'number', min: '0', step: '1', required: true, value: existing ? existing.reorderLevel : 10 },
    });

    const unitInput = el('input', {
      id: 'prod-unit',
      className: 'nx-input',
      attrs: { name: 'unit', type: 'text', required: true, value: existing?.unit || 'pcs', placeholder: 'pcs, boxes, kits' },
    });

    const statusSelect = el('select', { id: 'prod-status', className: 'nx-select', attrs: { name: 'status' } }, [
      el('option', { attrs: { value: 'active' }, text: 'Active' }),
      el('option', { attrs: { value: 'archived' }, text: 'Archived' }),
    ]);
    statusSelect.value = existing?.status || 'active';

    const imageInput = el('input', {
      id: 'prod-imageUrl',
      className: 'nx-input',
      attrs: { name: 'imageUrl', type: 'text', value: existing?.imageUrl || '', placeholder: '/assets/thumbs/laptops-workstations.svg or https://...' },
    });

    const previewImg = el('img', {
      className: 'product-thumb',
      attrs: {
        style: 'width:68px;height:68px;',
        src: existing?.imageUrl || '/assets/logo.svg',
        alt: 'Product preview',
      },
      on: {
        error: (ev) => {
          ev.target.src = '/assets/logo.svg';
        },
      },
    });

    imageInput.addEventListener('input', () => {
      previewImg.src = imageInput.value.trim() || '/assets/logo.svg';
    });

    const descInput = el('textarea', {
      id: 'prod-description',
      className: 'nx-textarea',
      attrs: { name: 'description', rows: '3', placeholder: 'Enter product specifications and warehouse notes...' },
      text: existing?.description || '',
    });

    const submitBtn = el(
      'button',
      { className: 'btn-nx-primary', attrs: { type: 'submit' } },
      [icon('bi-check2-circle'), el('span', { text: isEdit ? 'Save Product Changes' : 'Create Product' })]
    );

    const headerRow = el('div', { className: 'd-flex flex-wrap align-items-center justify-content-between gap-2 mb-4' }, [
      el('div', {}, [
        el('h2', { className: 'h4 mb-1 fw-bold', text: isEdit ? `Edit Product: ${existing.name}` : 'Add New Product' }),
        el('p', {
          className: 'text-secondary small mb-0',
          text: isEdit
            ? 'Stock quantities are audit-protected. Use Stock In or Stock Out to adjust inventory levels.'
            : 'Register a new SKU in the MongoDB catalog.',
        }),
      ]),
      el(
        'button',
        {
          className: 'btn-nx-secondary',
          attrs: { type: 'button' },
          on: { click: () => ctx.navigate('/products') },
        },
        [icon('bi-arrow-left'), el('span', { text: 'Back to Products' })]
      ),
    ]);

    const quantityNote = isEdit
      ? el('div', { className: 'small text-info mt-1' }, [
          el('span', { text: 'Stock quantity is read-only here. ' }),
          el(
            'a',
            {
              href: `/stock-in?product=${productId}`,
              on: {
                click: (e) => {
                  e.preventDefault();
                  ctx.navigate(`/stock-in?product=${productId}`);
                },
              },
            },
            'Adjust via Stock In'
          ),
        ])
      : null;

    const quantityCol = el('div', { className: 'col-12 col-md-4' }, [
      el('label', { className: 'nx-form-label', attrs: { for: 'prod-quantity' }, text: isEdit ? 'Current Stock (Audit-Locked)' : 'Initial Stock Quantity *' }),
      quantityInput,
      quantityNote,
      el('div', { className: 'nx-field-error', attrs: { 'data-error-for': 'quantity' } }),
    ]);

    const grid = el('div', { className: 'row g-3' }, [
      field('name', 'Product Name *', nameInput, 'col-12 col-md-6'),
      field('sku', 'Unique SKU *', skuInput, 'col-12 col-md-6'),
      field('category', 'Category *', catSelect, 'col-12 col-md-6'),
      field('supplier', 'Supplier *', supSelect, 'col-12 col-md-6'),
      field('purchasePrice', 'Purchase Price ($) *', purchaseInput, 'col-12 col-md-4'),
      field('sellingPrice', 'Selling Price ($) *', sellingInput, 'col-12 col-md-4'),
      field('unit', 'Unit of Measurement *', unitInput, 'col-12 col-md-4'),
      quantityCol,
      field('reorderLevel', 'Reorder Level Threshold *', reorderInput, 'col-12 col-md-4'),
      field('status', 'Product Status', statusSelect, 'col-12 col-md-4'),
      el('div', { className: 'col-12' }, [
        el('label', { className: 'nx-form-label', attrs: { for: 'prod-imageUrl' }, text: 'Product Image URL' }),
        el('div', { className: 'd-flex align-items-center gap-3' }, [
          previewImg,
          el('div', { className: 'flex-grow-1' }, [
            imageInput,
            el('div', { className: 'nx-field-error', attrs: { 'data-error-for': 'imageUrl' } }),
          ]),
        ]),
      ]),
      field('description', 'Description', descInput, 'col-12'),
    ]);

    const actions = el('div', { className: 'd-flex justify-content-end gap-2 mt-4 pt-3 border-top', attrs: { style: 'border-color: var(--nx-border) !important;' } }, [
      el(
        'button',
        {
          className: 'btn-nx-secondary',
          attrs: { type: 'button' },
          on: { click: () => ctx.navigate(isEdit ? `/products/${productId}` : '/products') },
        },
        [el('span', { text: 'Cancel' })]
      ),
      submitBtn,
    ]);

    form.append(headerRow, grid, actions);

    // Real-time inline validation on blur
    form.addEventListener('input', (e) => {
      const target = e.target;
      if (!target.name) return;
      const values = collectValues();
      const errs = validateProductForm(values, { isEdit });
      const errNode = form.querySelector(`[data-error-for="${target.name}"]`);
      if (errs[target.name]) {
        target.classList.add('is-invalid');
        if (errNode) errNode.textContent = errs[target.name];
      } else {
        target.classList.remove('is-invalid');
        if (errNode) errNode.textContent = '';
      }
    });

    function collectValues() {
      const payload = {
        name: nameInput.value.trim(),
        sku: skuInput.value.trim().toUpperCase(),
        category: catSelect.value,
        supplier: supSelect.value,
        purchasePrice: purchaseInput.value === '' ? '' : Number(purchaseInput.value),
        sellingPrice: sellingInput.value === '' ? '' : Number(sellingInput.value),
        reorderLevel: reorderInput.value === '' ? '' : Number(reorderInput.value),
        unit: unitInput.value.trim(),
        imageUrl: imageInput.value.trim(),
        description: descInput.value.trim(),
        status: statusSelect.value,
      };
      if (!isEdit) {
        payload.quantity = quantityInput.value === '' ? '' : Number(quantityInput.value);
      }
      return payload;
    }

    let submitting = false;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submitting) return;

      const values = collectValues();
      const clientErrors = validateProductForm(values, { isEdit });
      applyFormErrors(form, clientErrors);
      if (Object.keys(clientErrors).length > 0) {
        showToast('Please fix the highlighted validation errors.', 'warning');
        return;
      }

      submitting = true;
      submitBtn.disabled = true;
      submitBtn.textContent = isEdit ? 'Saving...' : 'Creating...';

      try {
        const res = isEdit
          ? await productService.update(productId, values)
          : await productService.create(values);

        showToast(res.message || 'Product saved successfully', 'success');
        ctx.refreshLowStockBadge();
        ctx.navigate(`/products/${res.data._id}`);
      } catch (err) {
        const mapped = mapServerErrorsToFields(err);
        applyFormErrors(form, mapped);
        showToast(err.message, 'error');
      } finally {
        submitting = false;
        submitBtn.disabled = false;
        clear(submitBtn);
        submitBtn.append(icon('bi-check2-circle'), el('span', { text: isEdit ? 'Save Product Changes' : 'Create Product' }));
      }
    });

    root.appendChild(form);
  } catch (err) {
    clear(root);
    root.appendChild(
      createErrorState({
        title: isEdit ? 'Product not found or unavailable' : 'Unable to load product form',
        message: err.message,
        onRetry: () => renderProductFormPage(container, ctx, { productId }),
      })
    );
  }
}
