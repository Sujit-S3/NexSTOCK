export function validateProductForm(values, { isEdit = false } = {}) {
  const errors = {};

  if (!values.name || values.name.trim().length < 2) {
    errors.name = 'Product name must be at least 2 characters.';
  }
  if (!values.sku || !/^[A-Za-z0-9\-_]{2,50}$/.test(values.sku.trim())) {
    errors.sku = 'SKU must be 2–50 characters (letters, numbers, hyphens, underscores).';
  }
  if (!values.category) {
    errors.category = 'Please select a category.';
  }
  if (!values.supplier) {
    errors.supplier = 'Please select a supplier.';
  }
  if (values.purchasePrice === '' || Number.isNaN(Number(values.purchasePrice)) || Number(values.purchasePrice) < 0) {
    errors.purchasePrice = 'Purchase price must be 0 or greater.';
  }
  if (values.sellingPrice === '' || Number.isNaN(Number(values.sellingPrice)) || Number(values.sellingPrice) < 0) {
    errors.sellingPrice = 'Selling price must be 0 or greater.';
  }
  if (!isEdit) {
    const qty = Number(values.quantity);
    if (values.quantity === '' || !Number.isInteger(qty) || qty < 0) {
      errors.quantity = 'Initial quantity must be a non-negative integer.';
    }
  }
  const reorder = Number(values.reorderLevel);
  if (values.reorderLevel === '' || !Number.isInteger(reorder) || reorder < 0) {
    errors.reorderLevel = 'Reorder level must be a non-negative integer.';
  }
  if (!values.unit || !values.unit.trim()) {
    errors.unit = 'Unit of measurement is required.';
  }
  if (values.imageUrl && values.imageUrl.trim()) {
    const raw = values.imageUrl.trim();
    if (!raw.startsWith('/assets/')) {
      try {
        const u = new URL(raw);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') {
          errors.imageUrl = 'Image URL must start with http://, https://, or /assets/.';
        }
      } catch {
        errors.imageUrl = 'Please enter a valid image URL.';
      }
    }
  }

  return errors;
}

export function validateCategoryForm(values) {
  const errors = {};
  if (!values.name || values.name.trim().length < 2) {
    errors.name = 'Category name must be at least 2 characters.';
  }
  if (values.color && !/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(values.color.trim())) {
    errors.color = 'Color must be a valid hex code (e.g. #10B981).';
  }
  return errors;
}

export function validateSupplierForm(values) {
  const errors = {};
  if (!values.name || values.name.trim().length < 2) {
    errors.name = 'Supplier name must be at least 2 characters.';
  }
  if (!values.companyName || values.companyName.trim().length < 2) {
    errors.companyName = 'Company name is required.';
  }
  if (!values.contactPerson || values.contactPerson.trim().length < 2) {
    errors.contactPerson = 'Contact person is required.';
  }
  if (!values.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!values.mobile || !/^[+]?[\d\s\-().]{7,20}$/.test(values.mobile.trim())) {
    errors.mobile = 'Please enter a valid mobile number (7–20 digits/symbols).';
  }
  if (!values.city || !values.city.trim()) {
    errors.city = 'City is required.';
  }
  if (!values.country || !values.country.trim()) {
    errors.country = 'Country is required.';
  }
  return errors;
}

export function validateStockMovementForm(values, { mode, availableStock = 0 } = {}) {
  const errors = {};
  if (!values.product) {
    errors.product = 'Please select a product.';
  }
  const qty = Number(values.quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    errors.quantity = 'Quantity must be a positive whole number (at least 1).';
  } else if (mode === 'STOCK_OUT' && qty > availableStock) {
    errors.quantity = `Cannot exceed current available stock (${availableStock}).`;
  }
  if (mode === 'STOCK_IN' && values.unitCost !== '' && values.unitCost !== undefined) {
    if (Number.isNaN(Number(values.unitCost)) || Number(values.unitCost) < 0) {
      errors.unitCost = 'Unit cost cannot be negative.';
    }
  }
  if (!values.reason || values.reason.trim().length < 2) {
    errors.reason = 'Please enter a reason for this stock movement.';
  }
  return errors;
}

export function applyFormErrors(formEl, errorMap = {}) {
  const inputs = formEl.querySelectorAll('[name]');
  let firstInvalid = null;

  inputs.forEach((input) => {
    const fieldName = input.getAttribute('name');
    const errorEl = formEl.querySelector(`[data-error-for="${fieldName}"]`);
    const msg = errorMap[fieldName] || '';

    if (msg) {
      input.classList.add('is-invalid');
      input.setAttribute('aria-invalid', 'true');
      if (errorEl) errorEl.textContent = msg;
      if (!firstInvalid) firstInvalid = input;
    } else {
      input.classList.remove('is-invalid');
      input.removeAttribute('aria-invalid');
      if (errorEl) errorEl.textContent = '';
    }
  });

  if (firstInvalid) {
    firstInvalid.focus();
  }
}

export function mapServerErrorsToFields(apiError) {
  const map = {};
  if (apiError && Array.isArray(apiError.errors)) {
    for (const item of apiError.errors) {
      if (item.field) {
        map[item.field] = item.message;
      }
    }
  }
  return map;
}
