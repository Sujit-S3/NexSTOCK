import { categoryService } from '../services/categoryService.js';
import { createAbortScope } from '../services/api.js';
import { el, clear, icon, createSkeletonRows, createEmptyState, createErrorState } from '../utils/dom.js';
import { formatCurrency, debounce } from '../utils/formatters.js';
import { validateCategoryForm, applyFormErrors, mapServerErrorsToFields } from '../utils/validators.js';
import { openModal, closeModal, confirmAction } from '../components/modal.js';
import { showToast } from '../components/toast.js';

const ICON_OPTIONS = [
  'bi-tag',
  'bi-laptop',
  'bi-display',
  'bi-router',
  'bi-hdd-stack',
  'bi-keyboard',
  'bi-lightning-charge',
  'bi-headphones',
  'bi-server',
  'bi-usb-symbol',
  'bi-printer',
  'bi-upc-scan',
  'bi-grid-1x2',
];

export async function renderCategoriesPage(container, ctx) {
  const scope = createAbortScope();
  let searchQuery = '';

  clear(container);
  const root = el('div', { className: 'page-enter' });
  container.appendChild(root);

  const searchInput = el('input', {
    className: 'nx-input',
    attrs: { type: 'search', placeholder: 'Search categories by name or slug...', 'aria-label': 'Search categories' },
  });

  const header = el('div', { className: 'nx-card mb-3 d-flex flex-wrap align-items-center justify-content-between gap-3' }, [
    el('div', {}, [
      el('h2', { className: 'h4 mb-1 fw-bold', text: 'Categories' }),
      el('p', {
        className: 'text-secondary small mb-0',
        text: 'Organize products into structured categories with live product counts.',
      }),
    ]),
    el(
      'button',
      {
        className: 'btn-nx-primary',
        attrs: { type: 'button' },
        on: { click: () => openCategoryFormModal() },
      },
      [icon('bi-plus-lg'), el('span', { text: 'New Category' })]
    ),
  ]);

  const filterCard = el('div', { className: 'nx-card mb-3' }, [
    el('div', { className: 'filter-bar mb-0' }, [
      el('div', { className: 'filter-search' }, [icon('bi-search'), searchInput]),
    ]),
  ]);

  const gridWrap = el('div');
  root.append(header, filterCard, gridWrap);

  searchInput.addEventListener(
    'input',
    debounce((e) => {
      searchQuery = e.target.value.trim();
      loadCategories();
    }, 280)
  );

  function openCategoryFormModal(existing = null) {
    const isEdit = Boolean(existing);
    const form = el('form', { attrs: { novalidate: true } });

    const nameInput = el('input', {
      id: 'cat-name',
      className: 'nx-input',
      attrs: { name: 'name', type: 'text', required: true, value: existing?.name || '', placeholder: 'e.g. Cloud Hardware' },
    });
    const descInput = el('textarea', {
      id: 'cat-desc',
      className: 'nx-textarea',
      attrs: { name: 'description', rows: '2', placeholder: 'Brief category description...' },
      text: existing?.description || '',
    });
    const iconSelect = el(
      'select',
      { id: 'cat-icon', className: 'nx-select', attrs: { name: 'icon' } },
      ICON_OPTIONS.map((ic) => el('option', { attrs: { value: ic }, text: ic }))
    );
    iconSelect.value = existing?.icon || 'bi-tag';

    const colorInput = el('input', {
      id: 'cat-color',
      className: 'nx-input',
      attrs: { name: 'color', type: 'color', value: existing?.color || '#10B981', style: 'height:42px;padding:4px;' },
    });

    form.append(
      el('div', { className: 'mb-3' }, [
        el('label', { className: 'nx-form-label', attrs: { for: 'cat-name' }, text: 'Category Name *' }),
        nameInput,
        el('div', { className: 'nx-field-error', attrs: { 'data-error-for': 'name' } }),
      ]),
      el('div', { className: 'mb-3' }, [
        el('label', { className: 'nx-form-label', attrs: { for: 'cat-desc' }, text: 'Description' }),
        descInput,
        el('div', { className: 'nx-field-error', attrs: { 'data-error-for': 'description' } }),
      ]),
      el('div', { className: 'row g-3' }, [
        el('div', { className: 'col-8' }, [
          el('label', { className: 'nx-form-label', attrs: { for: 'cat-icon' }, text: 'Bootstrap Icon' }),
          iconSelect,
        ]),
        el('div', { className: 'col-4' }, [
          el('label', { className: 'nx-form-label', attrs: { for: 'cat-color' }, text: 'Accent Color' }),
          colorInput,
        ]),
      ])
    );

    const saveBtn = el('button', { className: 'btn-nx-primary', attrs: { type: 'button' }, text: isEdit ? 'Save Changes' : 'Create Category' });

    let submitting = false;
    const submitHandler = async () => {
      if (submitting) return;
      const values = {
        name: nameInput.value.trim(),
        description: descInput.value.trim(),
        icon: iconSelect.value,
        color: colorInput.value,
      };
      const errs = validateCategoryForm(values);
      applyFormErrors(form, errs);
      if (Object.keys(errs).length > 0) return;

      submitting = true;
      saveBtn.disabled = true;
      try {
        const res = isEdit
          ? await categoryService.update(existing._id, values)
          : await categoryService.create(values);
        showToast(res.message || 'Category saved', 'success');
        closeModal();
        await loadCategories();
      } catch (err) {
        applyFormErrors(form, mapServerErrorsToFields(err));
        showToast(err.message, 'error');
      } finally {
        submitting = false;
        saveBtn.disabled = false;
      }
    };

    saveBtn.addEventListener('click', submitHandler);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      submitHandler();
    });

    openModal({
      title: isEdit ? `Edit Category: ${existing.name}` : 'Create Category',
      bodyNode: form,
      footerNodes: [
        el('button', { className: 'btn-nx-secondary', attrs: { type: 'button' }, text: 'Cancel', on: { click: closeModal } }),
        saveBtn,
      ],
    });
  }

  async function openCategoryDetails(catId) {
    try {
      const res = await categoryService.getById(catId);
      const { category, products = [] } = res.data;

      const body = el('div', {}, [
        el('p', { className: 'text-secondary', text: category.description || 'No description provided.' }),
        el('div', { className: 'small mb-3', text: `Slug: ${category.slug} • Total Linked Products: ${category.productCount}` }),
        el('h6', { className: 'fw-bold mb-2', text: 'Linked Products' }),
        products.length === 0
          ? el('p', { className: 'text-muted small mb-0', text: 'No products assigned to this category yet.' })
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
        title: category.name,
        bodyNode: body,
        footerNodes: [
          el('button', { className: 'btn-nx-secondary', attrs: { type: 'button' }, text: 'Close', on: { click: closeModal } }),
          el('button', {
            className: 'btn-nx-primary',
            attrs: { type: 'button' },
            text: 'Filter Products',
            on: {
              click: () => {
                closeModal();
                ctx.navigate(`/products?category=${category._id}`);
              },
            },
          }),
        ],
      });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleDelete(cat) {
    const ok = await confirmAction({
      title: `Delete Category "${cat.name}"?`,
      message:
        cat.productCount > 0
          ? `This category currently has ${cat.productCount} active product(s). Deletion is blocked until dependencies are reassigned.`
          : 'This will permanently delete the category.',
      confirmText: 'Delete Category',
    });
    if (!ok) return;

    try {
      const res = await categoryService.remove(cat._id);
      showToast(res.message || 'Category deleted', 'success');
      await loadCategories();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function loadCategories() {
    clear(gridWrap);
    gridWrap.appendChild(createSkeletonRows(4, 68));
    const signal = scope.nextSignal();

    try {
      const res = await categoryService.list({ search: searchQuery, limit: 100 }, signal);
      const items = res.data || [];

      clear(gridWrap);
      if (items.length === 0) {
        gridWrap.appendChild(
          createEmptyState({
            iconName: 'bi-tags',
            title: 'No categories found',
            description: 'Create categories to organize products and track category valuations.',
            actionLabel: 'Create Category',
            onAction: () => openCategoryFormModal(),
          })
        );
        return;
      }

      const grid = el('div', { className: 'entity-grid' });
      items.forEach((cat) => {
        const card = el('div', { className: 'nx-card d-flex flex-column justify-content-between gap-3' }, [
          el('div', {}, [
            el('div', { className: 'd-flex align-items-start justify-content-between gap-2 mb-2' }, [
              el('div', { className: 'd-flex align-items-center gap-2' }, [
                el(
                  'div',
                  {
                    className: 'kpi-icon',
                    attrs: { style: `background:${cat.color || '#10B981'}22;color:${cat.color || '#10B981'};` },
                  },
                  [icon(cat.icon || 'bi-tag')]
                ),
                el('div', {}, [
                  el('h3', { className: 'h6 fw-bold mb-0', text: cat.name }),
                  el('span', { className: 'small text-muted font-monospace', text: cat.slug }),
                ]),
              ]),
              el('span', { className: 'nx-badge nx-badge-neutral', text: `${cat.productCount || 0} SKUs` }),
            ]),
            el('p', { className: 'small text-secondary mb-2', text: cat.description || 'No description' }),
            el('div', { className: 'small text-secondary d-flex justify-content-between' }, [
              el('span', { text: `Units: ${cat.totalStock || 0}` }),
              el('span', { className: 'fw-semibold', text: formatCurrency(cat.totalValue || 0) }),
            ]),
          ]),
          el('div', { className: 'd-flex gap-2 pt-2 border-top', attrs: { style: 'border-color: var(--nx-border) !important;' } }, [
            el('button', {
              className: 'btn-nx-secondary btn-sm flex-grow-1',
              attrs: { type: 'button' },
              text: 'Details',
              on: { click: () => openCategoryDetails(cat._id) },
            }),
            el('button', {
              className: 'btn-icon',
              attrs: { type: 'button', title: 'Edit category', 'aria-label': `Edit ${cat.name}` },
              on: { click: () => openCategoryFormModal(cat) },
            }, [icon('bi-pencil')]),
            el('button', {
              className: 'btn-icon text-danger',
              attrs: { type: 'button', title: 'Delete category', 'aria-label': `Delete ${cat.name}` },
              on: { click: () => handleDelete(cat) },
            }, [icon('bi-trash')]),
          ]),
        ]);
        grid.appendChild(card);
      });

      gridWrap.appendChild(grid);
    } catch (err) {
      if (err.isAborted) return;
      clear(gridWrap);
      gridWrap.appendChild(
        createErrorState({
          title: 'Failed to load categories',
          message: err.message,
          onRetry: loadCategories,
        })
      );
    }
  }

  await loadCategories();
  return () => scope.abort();
}
