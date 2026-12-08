const request = require('supertest');
const app = require('../src/app');
const Product = require('../src/models/Product');
const InventoryTransaction = require('../src/models/InventoryTransaction');
const {
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
  createBaseFixtures,
  createSampleProduct,
} = require('./setupTestDb');

describe('Products API (/api/v1/products)', () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  test('POST /products creates a product and initial opening stock transaction', async () => {
    const { category, supplier } = await createBaseFixtures();

    const res = await request(app).post('/api/v1/products').send({
      name: 'Enterprise Router X1',
      sku: 'NX-RTR-001',
      description: 'Dual-band enterprise router',
      category: String(category._id),
      supplier: String(supplier._id),
      purchasePrice: 120,
      sellingPrice: 199,
      quantity: 30,
      reorderLevel: 8,
      unit: 'pcs',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.sku).toBe('NX-RTR-001');
    expect(res.body.data.stockStatus).toBe('in-stock');

    const txCount = await InventoryTransaction.countDocuments({ product: res.body.data._id });
    expect(txCount).toBe(1);
  });

  test('POST /products rejects duplicate SKU with 409 Conflict', async () => {
    const { category, supplier } = await createBaseFixtures();
    await createSampleProduct({ category, supplier, sku: 'DUP-SKU-1' });

    const res = await request(app).post('/api/v1/products').send({
      name: 'Another Device',
      sku: 'dup-sku-1',
      category: String(category._id),
      supplier: String(supplier._id),
      purchasePrice: 50,
      sellingPrice: 90,
      quantity: 10,
      reorderLevel: 3,
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.errors[0].field).toBe('sku');
  });

  test('POST /products validates invalid prices, negative quantity, and bad category ID', async () => {
    const res = await request(app).post('/api/v1/products').send({
      name: '',
      sku: 'BAD SKU!',
      category: 'not-an-id',
      supplier: 'not-an-id',
      purchasePrice: -10,
      sellingPrice: -5,
      quantity: -2,
    });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(Array.isArray(res.body.errors)).toBe(true);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  test('GET /products supports search, category, stockStatus, sorting, and pagination', async () => {
    const { category, supplier } = await createBaseFixtures();
    await createSampleProduct({
      category,
      supplier,
      name: 'Alpha Laptop',
      sku: 'ALPHA-1',
      sellingPrice: 1200,
      quantity: 20,
      reorderLevel: 5,
    });
    await createSampleProduct({
      category,
      supplier,
      name: 'Beta Mouse',
      sku: 'BETA-1',
      sellingPrice: 40,
      quantity: 3,
      reorderLevel: 5,
    });
    await createSampleProduct({
      category,
      supplier,
      name: 'Gamma Keyboard',
      sku: 'GAMMA-1',
      sellingPrice: 100,
      quantity: 0,
      reorderLevel: 5,
    });

    // Low-stock filter
    const lowRes = await request(app).get('/api/v1/products?stockStatus=low-stock');
    expect(lowRes.status).toBe(200);
    expect(lowRes.body.data).toHaveLength(1);
    expect(lowRes.body.data[0].sku).toBe('BETA-1');

    // Search + sort + pagination
    const sortRes = await request(app).get('/api/v1/products?sortBy=price&order=asc&page=1&limit=2');
    expect(sortRes.status).toBe(200);
    expect(sortRes.body.data).toHaveLength(2);
    expect(sortRes.body.data[0].sku).toBe('BETA-1');
    expect(sortRes.body.pagination.total).toBe(3);
    expect(sortRes.body.pagination.totalPages).toBe(2);

    // Search query
    const searchRes = await request(app).get('/api/v1/products?search=Alpha');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].name).toBe('Alpha Laptop');
  });

  test('GET /products/low-stock returns active items at or below reorder level', async () => {
    const { category, supplier } = await createBaseFixtures();
    await createSampleProduct({ category, supplier, sku: 'OK-1', quantity: 25, reorderLevel: 5 });
    await createSampleProduct({ category, supplier, sku: 'LOW-1', quantity: 4, reorderLevel: 5 });
    await createSampleProduct({ category, supplier, sku: 'ZERO-1', quantity: 0, reorderLevel: 5 });

    const res = await request(app).get('/api/v1/products/low-stock');
    expect(res.status).toBe(200);
    expect(res.body.data.map((p) => p.sku).sort()).toEqual(['LOW-1', 'ZERO-1']);
  });

  test('GET /products/:id rejects invalid MongoDB ObjectId with 400 and missing ID with 404', async () => {
    const badRes = await request(app).get('/api/v1/products/invalid-id');
    expect(badRes.status).toBe(400);

    const missingRes = await request(app).get('/api/v1/products/660000000000000000000099');
    expect(missingRes.status).toBe(404);
  });

  test('PUT and PATCH /products/:id update metadata but block direct quantity bypass', async () => {
    const { product } = await createSampleProduct({ quantity: 12 });

    const patchRes = await request(app)
      .patch(`/api/v1/products/${product._id}`)
      .send({ sellingPrice: 950 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.sellingPrice).toBe(950);

    const bypassRes = await request(app)
      .put(`/api/v1/products/${product._id}`)
      .send({ name: 'Bypass Attempt', quantity: 999 });
    expect(bypassRes.status).toBe(422);
    expect(bypassRes.body.errors[0].field).toBe('quantity');
  });

  test('DELETE /products/:id deletes product without history, and archives product with history', async () => {
    const { category, supplier } = await createBaseFixtures();

    // Product with 0 quantity -> no transaction history -> hard deleted
    const { product: noHistory } = await createSampleProduct({
      category,
      supplier,
      sku: 'NO-HIST-1',
      quantity: 0,
    });
    const delRes = await request(app).delete(`/api/v1/products/${noHistory._id}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);
    expect(await Product.findById(noHistory._id)).toBeNull();

    // Product created via API with quantity 10 -> has opening transaction -> safely archived
    const createRes = await request(app).post('/api/v1/products').send({
      name: 'Audited Item',
      sku: 'AUD-1',
      category: String(category._id),
      supplier: String(supplier._id),
      purchasePrice: 10,
      sellingPrice: 20,
      quantity: 10,
    });
    const prodId = createRes.body.data._id;

    const archiveRes = await request(app).delete(`/api/v1/products/${prodId}`);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.data.archived).toBe(true);
    expect(archiveRes.body.data.deleted).toBe(false);

    const stored = await Product.findById(prodId);
    expect(stored.status).toBe('archived');
  });
});
