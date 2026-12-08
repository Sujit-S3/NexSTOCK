import { supplierService } from '../services/supplierService.js';
import { createAbortScope } from '../services/api.js';
import { el, clear, icon, createSkeletonRows, createEmptyState, createErrorState } from '../utils/dom.js';
import { formatCurrency, debounce } from '../utils/formatters.js';
import { validateSupplierForm, applyFormErrors, mapServerErrorsToFields } from '../utils/validators.js';
import { openModal, closeModal, confirmAction } from '../components/modal.js';
import { showToast } from '../components/toast.js';

export async function renderSuppliersPage(container, ctx) {
  const scope = createAbortScope();
  const state = { search: '', status: 'all' };

  clear(container);
  const root = el('div', { className: 'page-enter' });
  container.appendChild(root);

  const searchInput = el('input', {
    className: 'nx-input',
    attrs: { type: 'search', placeholder: 'Search suppliers by name, company, email, or city...', 'aria-label': 'Search suppliers' },
  });

  const statusSelect = el('select', { className: 'nx-select', attrs: { 'aria-label': 'Filter supplier status' } }, [
    el('option', { attrs: { value: 'all' }, text: 'All Statuses' }),
    el('option', { attrs: { value: 'active' }, text: 'Active Only' }),
    el('option', { attrs: { value: 'inactive' }, text: 'Inactive Only' }),
  ]);

  const header = el('div', { className: 'nx-card mb-3 d-flex flex-wrap align-items-center justify-content-between gap-3' }, [
    el('div', {}, [
      el('h2', { className: 'h4 mb-1 fw-bold', text: 'Suppliers' }),
      el('p', {
        className: 'text-secondary small mb-0',
        text: 'Manage vendor contacts, sourcing locations, and linked product catalogs.',
      }),
    ]),
    el(
      'button',
      {
        className: 'btn-nx-primary',
        attrs: { type: 'button' },
        on: { click: () => openSupplierModal() },
      },
      [icon('bi-plus-lg'), el('span', { text: 'Add Supplier' })]
    ),
  ]);

  const filterCard = el('div', { className: 'nx-card mb-3' }, [
    el('div', { className: 'filter-bar mb-0' }, [
      el('div', { className: 'filter-search' }, [icon('bi-search'), searchInput]),
      el('div', { attrs: { style: 'min-width:150px;' } }, [statusSelect]),
    ]),
  ]);

  const gridWrap = el('div');
  root.append(header, filterCard, gridWrap);

  searchInput.addEventListener(
    'input',
    debounce((e) => {
      state.search = e.target.value.trim();
      loadSuppliers();
    }, 280)
  );
  statusSelect.addEventListener('change', (e) => {
    state.status = e.target.value;
    loadSuppliers();
  });

  function openSupplierModal(existing = null) {
    const isEdit = Boolean(existing);
    const form = el('form', { attrs: { novalidate: true } });

    const inputs = {
      name: el('input', { id: 'sup-name', className: 'nx-input', attrs: { name: 'name', value: existing?.name || '', required: true } }),
      companyName: el('input', { id: 'sup-companyName', className: 'nx-input', attrs: { name: 'companyName', value: existing?.companyName || '', required: true } }),
      contactPerson: el('input', { id: 'sup-contactPerson', className: 'nx-input', attrs: { name: 'contactPerson', value: existing?.contactPerson || '', required: true } }),
      email: el('input', { id: 'sup-email', className: 'nx-input', attrs: { name: 'email', type: 'email', value: existing?.email || '', required: true } }),
      mobile: el('input', { id: 'sup-mobile', className: 'nx-input', attrs: { name: 'mobile', value: existing?.mobile || '', required: true } }),
      address: el('input', { id: 'sup-address', className: 'nx-input', attrs: { name: 'address', value: existing?.address || '' } }),
      city: el('input', { id: 'sup-city', className: 'nx-input', attrs: { name: 'city', value: existing?.city || '', required: true } }),
      country: el('input', { id: 'sup-country', className: 'nx-input', attrs: { name: 'country', value: existing?.country || '', required: true } }),
      status: el('select', { id: 'sup-status', className: 'nx-select', attrs: { name: 'status' } }, [
        el('option', { attrs: { value: 'active' }, text: 'Active' }),
        el('option', { attrs: { value: 'inactive' }, text: 'Inactive' }),
      ]),
    };
    inputs.status.value = existing?.status || 'active';

    const makeCol = (key, label, col = 'col-12 col-md-6') =>
      el('div', { className: col }, [
        el('label', { className: 'nx-form-label', attrs: { for: `sup-${key}` }, text: label }),
        inputs[key],
        el('div', { className: 'nx-field-error', attrs: { 'data-error-for': key } }),
      ]);

    form.appendChild(
      el('div', { className: 'row g-3' }, [
        makeCol('name', 'Supplier Name *'),
        makeCol('companyName', 'Company Name *'),
        makeCol('contactPerson', 'Contact Person *'),
        makeCol('email', 'Email Address *'),
        makeCol('mobile', 'Mobile Number *'),
        makeCol('status', 'Status'),
        makeCol('city', 'City *'),
        makeCol('country', 'Country *'),
        makeCol('address', 'Street Address', 'col-12'),
      ])
    );

    const saveBtn = el('button', {
      className: 'btn-nx-primary',
      attrs: { type: 'button' },
      text: isEdit ? 'Save Changes' : 'Add Supplier',
    });

    let submitting = false;
    const handleSubmit = async () => {
      if (submitting) return;
      const values = Object.fromEntries(
        Object.entries(inputs).map(([k, node]) => [k, node.value.trim()])
      );
      const errs = validateSupplierForm(values);
      applyFormErrors(form, errs);
      if (Object.keys(errs).length > 0) return;

      submitting = true;
      saveBtn.disabled = true;
      try {
        const res = isEdit
          ? await supplierService.update(existing._id, values)
          : await supplierService.create(values);
        showToast(res.message || 'Supplier saved', 'success');
        closeModal();
        await loadSuppliers();
      } catch (err) {
        applyFormErrors(form, mapServerErrorsToFields(err));
        showToast(err.message, 'error');
      } finally {
        submitting = false;
        saveBtn.disabled = false;
      }
    };

    saveBtn.addEventListener('click', handleSubmit);
    openModal({
      title: isEdit ? `Edit Supplier: ${existing.companyName}` : 'Add Supplier',
      size: 'lg',
      bodyNode: form,
      footerNodes: [
        el('button', { className: 'btn-nx-secondary', attrs: { type: 'button' }, text: 'Cancel', on: { click: closeModal } }),
        saveBtn,
      ],
    });
  }

  async function openSupplierDetails(id) {
    try {
      const res = await supplierService.getById(id);
      const { supplier, products = [] } = res.data;

      const body = el('div', {}, [
        el('div', { className: 'mb-3 small text-secondary' }, [
          el('div', { text: `Contact: ${supplier.contactPerson} • ${supplier.email} • ${supplier.mobile}` }),
          el('div', { text: `Location: ${supplier.address ? `${supplier.address}, ` : ''}${supplier.city}, ${supplier.country}` }),
        ]),
        el('h6', { className: 'fw-bold mb-2', text: `Supplied Products (${supplier.productCount})` }),
        products.length === 0
          ? el('p', { className: 'text-muted small mb-0', text: 'No products currently linked to this supplier.' })
          : el(
              'ul',
              { className: 'list-group list-group-flush' },
              products.map((p) =>
                el('li', { className: 'list-group-item bg-transparent text-reset px-0 d-flex justify-content-between' }, [
                  el('span', { text: `${p.name} (${p.sku})` }),
                  el('span', { className: 'fw-semibold', text: `${p.quantity} ${p.unit || 'pcs'}` }),
                ])
              )
            ),
      ]);

      openModal({
        title: supplier.companyName || supplier.name,
        bodyNode: body,
        footerNodes: [
          el('button', { className: 'btn-nx-secondary', attrs: { type: 'button' }, text: 'Close', on: { click: closeModal } }),
          el('button', {
            className: 'btn-nx-primary',
            attrs: { type: 'button' },
            text: 'View Supplier Products',
            on: {
              click: () => {
                closeModal();
                ctx.navigate(`/products?supplier=${supplier._id}`);
              },
            },
          }),
        ],
      });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleDelete(sup) {
    const ok = await confirmAction({
      title: `Delete Supplier "${sup.companyName}"?`,
      message:
        sup.productCount > 0
          ? `This supplier has ${sup.productCount} active product(s). Deletion is blocked until dependencies are resolved.`
          : 'This will permanently delete the supplier record.',
      confirmText: 'Delete Supplier',
    });
    if (!ok) return;

    try {
      const res = await supplierService.remove(sup._id);
      showToast(res.message || 'Supplier deleted', 'success');
      await loadSuppliers();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function loadSuppliers() {
    clear(gridWrap);
    gridWrap.appendChild(createSkeletonRows(4, 70));
    const signal = scope.nextSignal();

    try {
      const res = await supplierService.list({ ...state, limit: 100 }, signal);
      const items = res.data || [];

      clear(gridWrap);
      if (items.length === 0) {
        gridWrap.appendChild(
          createEmptyState({
            iconName: 'bi-truck',
            title: 'No suppliers found',
            description: 'Add suppliers to track sourcing channels and purchase valuations.',
            actionLabel: 'Add Supplier',
            onAction: () => openSupplierModal(),
          })
        );
        return;
      }

      const grid = el('div', { className: 'entity-grid' });
      items.forEach((sup) => {
        const isActive = sup.status === 'active';
        grid.appendChild(
          el('div', { className: 'nx-card d-flex flex-column justify-content-between gap-3' }, [
            el('div', {}, [
              el('div', { className: 'd-flex align-items-start justify-content-between gap-2 mb-2' }, [
                el('div', {}, [
                  el('h3', { className: 'h6 fw-bold mb-0', text: sup.companyName }),
                  el('div', { className: 'small text-secondary', text: `${sup.name} • ${sup.contactPerson}` }),
                ]),
                el('span', {
                  className: `nx-badge ${isActive ? 'nx-badge-success' : 'nx-badge-neutral'}`,
                  text: isActive ? 'Active' : 'Inactive',
                }),
              ]),
              el('div', { className: 'small text-secondary mb-2' }, [
                el('div', { text: sup.email }),
                el('div', { text: `${sup.mobile} • ${sup.city}, ${sup.country}` }),
              ]),
              el('div', { className: 'small d-flex justify-content-between pt-2 border-top', attrs: { style: 'border-color: var(--nx-border) !important;' } }, [
                el('span', { className: 'text-secondary', text: `${sup.productCount || 0} products (${sup.totalStock || 0} units)` }),
                el('span', { className: 'fw-semibold', text: formatCurrency(sup.totalPurchaseValue || 0) }),
              ]),
            ]),
            el('div', { className: 'd-flex gap-2' }, [
              el('button', {
                className: 'btn-nx-secondary btn-sm flex-grow-1',
                attrs: { type: 'button' },
                text: 'Details',
                on: { click: () => openSupplierDetails(sup._id) },
              }),
              el('button', {
                className: 'btn-icon',
                attrs: { type: 'button', title: 'Edit supplier', 'aria-label': `Edit ${sup.name}` },
                on: { click: () => openSupplierModal(sup) },
              }, [icon('bi-pencil')]),
              el('button', {
                className: 'btn-icon text-danger',
                attrs: { type: 'button', title: 'Delete supplier', 'aria-label': `Delete ${sup.name}` },
                on: { click: () => handleDelete(sup) },
              }, [icon('bi-trash')]),
            ]),
          ])
        );
      });
      gridWrap.appendChild(grid);
    } catch (err) {
      if (err.isAborted) return;
      clear(gridWrap);
      gridWrap.appendChild(
        createErrorState({
          title: 'Failed to load suppliers',
          message: err.message,
          onRetry: loadSuppliers,
        })
      );
    }
  }

  await loadSuppliers();
  return () => scope.abort();
}
