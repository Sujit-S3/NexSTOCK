const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { JSDOM } = require('jsdom');

const clientJs = (rel) => pathToFileURL(path.resolve(__dirname, '../../client/js', rel)).href;

function setupDomEnvironment() {
  const html = fs.readFileSync(path.resolve(__dirname, '../../client/index.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost:5000/dashboard' });

  global.window = dom.window;
  global.document = dom.window.document;
  global.HTMLElement = dom.window.HTMLElement;
  global.Node = dom.window.Node;
  global.Event = dom.window.Event;
  global.CustomEvent = dom.window.CustomEvent;
  global.URLSearchParams = dom.window.URLSearchParams;
  global.localStorage = dom.window.localStorage;
  global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
  global.Chart = function MockChart() {
    return { destroy: jest.fn() };
  };

  return dom;
}

describe('NexSTOCK Frontend ES Modules, API Client & Dynamic DOM', () => {
  let dom;

  beforeEach(() => {
    dom = setupDomEnvironment();
  });

  afterEach(() => {
    delete global.fetch;
    if (dom) dom.window.close();
  });

  test('API client sends JSON headers, handles 204, throws on 4xx/5xx, and retries GET only', async () => {
    const { api, ApiClientError } = await import(clientJs('services/api.js'));

    // 1. 204 No Content
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      status: 204,
      headers: new Map(),
    });
    const noContent = await api.delete('/products/123');
    expect(noContent.success).toBe(true);

    // 2. Non-OK 422 JSON error does NOT resolve silently
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 422,
      headers: { get: () => 'application/json' },
      json: async () => ({
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'sku', message: 'SKU already exists' }],
      }),
    });
    await expect(api.post('/products', { name: 'X' })).rejects.toBeInstanceOf(ApiClientError);
    expect(global.fetch).toHaveBeenCalledTimes(1); // POST must not retry

    // 3. GET retries on 503 then succeeds
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        headers: { get: () => 'application/json' },
        json: async () => ({ success: false, message: 'Unavailable' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        json: async () => ({ success: true, data: { ok: true } }),
      });

    const recovered = await api.get('/health');
    expect(recovered.data.ok).toBe(true);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  test('Router resolves all 15 application routes and 404 fallback', async () => {
    const { matchRoute } = await import(clientJs('router.js'));

    const expected = [
      ['/', 'Dashboard'],
      ['/dashboard', 'Dashboard'],
      ['/products', 'Products'],
      ['/products/new', 'Add Product'],
      ['/products/660000000000000000000001/edit', 'Edit Product'],
      ['/products/660000000000000000000001', 'Product Details'],
      ['/categories', 'Categories'],
      ['/suppliers', 'Suppliers'],
      ['/stock-in', 'Stock In'],
      ['/stock-out', 'Stock Out'],
      ['/transactions', 'Transaction History'],
      ['/analytics', 'Analytics'],
      ['/reports', 'Reports'],
      ['/settings', 'Settings'],
      ['/api-docs', 'API Documentation'],
      ['/some/nonexistent/route', 'Page Not Found'],
    ];

    for (const [routePath, expectedTitle] of expected) {
      const matched = matchRoute(routePath);
      expect(matched.title).toBe(expectedTitle);
    }
  });

  test('Products page fetches from API, updates DOM dynamically, and handles empty/error states', async () => {
    const { renderProductsPage } = await import(clientJs('pages/productsPage.js'));

    const mockProducts = [
      {
        _id: '660000000000000000000011',
        name: 'Quantum Switch 24P',
        sku: 'NX-SW-024',
        category: { _id: 'c1', name: 'Networking' },
        supplier: { _id: 's1', companyName: 'Vanguard Net' },
        sellingPrice: 399.5,
        quantity: 14,
        reorderLevel: 5,
        unit: 'pcs',
        status: 'active',
      },
    ];

    global.fetch = jest.fn((url) => {
      const u = String(url);
      if (u.includes('/categories')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          json: async () => ({ success: true, data: [{ _id: 'c1', name: 'Networking' }] }),
        });
      }
      if (u.includes('/suppliers')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          json: async () => ({ success: true, data: [{ _id: 's1', companyName: 'Vanguard Net' }] }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        json: async () => ({
          success: true,
          data: mockProducts,
          pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
        }),
      });
    });

    const container = document.getElementById('page-container');
    const ctx = { navigate: jest.fn(), refreshLowStockBadge: jest.fn() };
    await renderProductsPage(container, ctx);

    expect(container.textContent).toContain('Quantum Switch 24P');
    expect(container.textContent).toContain('NX-SW-024');
    expect(container.textContent).toContain('In Stock');

    // Verify network failure triggers retry error state
    global.fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    await renderProductsPage(container, ctx);
    expect(container.textContent).toContain('Failed to load products');
    expect(container.textContent).toContain('Retry Request');
  });

  test('Stock Out page prevents oversell inline and attaches Idempotency-Key on valid submit', async () => {
    const { renderStockMovementPage } = await import(clientJs('pages/stockMovementPage.js'));

    const prodId = '660000000000000000000022';
    global.fetch = jest.fn((url) => {
      if (String(url).includes('/products')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          json: async () => ({
            success: true,
            data: [
              {
                _id: prodId,
                name: 'NVMe SSD 2TB',
                sku: 'NX-SSD-2',
                quantity: 10,
                reorderLevel: 3,
                purchasePrice: 120,
                unit: 'pcs',
              },
            ],
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 201,
        headers: { get: () => 'application/json' },
        json: async () => ({
          success: true,
          message: 'Stock Out transaction recorded successfully',
          data: {
            reference: 'TXN-TEST-001',
            previousStock: 10,
            updatedStock: 6,
            quantity: 4,
            transactionDate: new Date().toISOString(),
            product: { name: 'NVMe SSD 2TB', sku: 'NX-SSD-2' },
          },
        }),
      });
    });

    const container = document.getElementById('page-container');
    const ctx = { navigate: jest.fn(), refreshLowStockBadge: jest.fn() };
    await renderStockMovementPage(container, ctx, { mode: 'STOCK_OUT' });

    const select = document.getElementById('stk-product');
    const qty = document.getElementById('stk-quantity');
    const reason = document.getElementById('stk-reason');
    const form = container.querySelector('form');

    select.value = prodId;
    select.dispatchEvent(new dom.window.Event('change'));
    qty.value = '50'; // Exceeds stock of 10
    reason.value = 'Oversell test';
    form.dispatchEvent(new dom.window.Event('submit', { cancelable: true }));

    // Should block client-side without calling POST /transactions/stock-out
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('Cannot exceed current available stock (10)');

    // Now submit valid quantity 4
    qty.value = '4';
    qty.dispatchEvent(new dom.window.Event('input'));
    form.dispatchEvent(new dom.window.Event('submit', { cancelable: true }));

    await new Promise((r) => setTimeout(r, 30));

    expect(global.fetch).toHaveBeenCalledTimes(2);
    const [, postOptions] = global.fetch.mock.calls[1];
    expect(postOptions.method).toBe('POST');
    expect(postOptions.headers['Idempotency-Key']).toBeTruthy();
    expect(container.textContent).toContain('TXN-TEST-001');
  });

  test('Validators catch invalid product, supplier, and category inputs cleanly', async () => {
    const {
      validateProductForm,
      validateSupplierForm,
      validateCategoryForm,
    } = await import(clientJs('utils/validators.js'));

    const prodErrs = validateProductForm({
      name: 'A',
      sku: 'bad sku',
      category: '',
      supplier: '',
      purchasePrice: -1,
      sellingPrice: -5,
      quantity: -2,
      reorderLevel: 1.5,
      unit: '',
    });
    expect(Object.keys(prodErrs)).toEqual(
      expect.arrayContaining([
        'name',
        'sku',
        'category',
        'supplier',
        'purchasePrice',
        'sellingPrice',
        'quantity',
        'reorderLevel',
        'unit',
      ])
    );

    const supErrs = validateSupplierForm({
      name: 'X',
      companyName: '',
      contactPerson: '',
      email: 'invalid',
      mobile: 'abc',
      city: '',
      country: '',
    });
    expect(Object.keys(supErrs).length).toBeGreaterThanOrEqual(6);

    const catErrs = validateCategoryForm({ name: 'X', color: 'not-hex' });
    expect(catErrs.name).toBeTruthy();
    expect(catErrs.color).toBeTruthy();
  });
});
