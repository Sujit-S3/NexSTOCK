const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const {
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
  createBaseFixtures,
  createSampleProduct,
} = require('./setupTestDb');

describe('Dashboard, Reports, CSV Security & System Error Handling', () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  test('Dashboard aggregation endpoints return accurate live calculations', async () => {
    const { category, supplier } = await createBaseFixtures();
    await createSampleProduct({
      category,
      supplier,
      sku: 'DASH-1',
      purchasePrice: 100,
      sellingPrice: 150,
      quantity: 10,
      reorderLevel: 5,
    });
    await createSampleProduct({
      category,
      supplier,
      sku: 'DASH-2',
      purchasePrice: 50,
      sellingPrice: 80,
      quantity: 0,
      reorderLevel: 4,
    });

    const statsRes = await request(app).get('/api/v1/dashboard/stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.totalProducts).toBe(2);
    expect(statsRes.body.data.totalStockUnits).toBe(10);
    expect(statsRes.body.data.totalPurchaseValue).toBe(1000);
    expect(statsRes.body.data.totalSellingValue).toBe(1500);
    expect(statsRes.body.data.outOfStockProducts).toBe(1);

    const moveRes = await request(app).get('/api/v1/dashboard/stock-movement?months=3');
    expect(moveRes.status).toBe(200);
    expect(moveRes.body.data.monthly.length).toBeGreaterThanOrEqual(3);

    const distRes = await request(app).get('/api/v1/dashboard/category-distribution');
    expect(distRes.status).toBe(200);
    expect(distRes.body.data[0].productCount).toBe(2);

    const actRes = await request(app).get('/api/v1/dashboard/recent-activity');
    expect(actRes.status).toBe(200);
    expect(actRes.body.data.lowStockAlerts).toHaveLength(1);
  });

  test('Reports and CSV export protect against spreadsheet formula injection', async () => {
    const { category, supplier } = await createBaseFixtures();
    await createSampleProduct({
      category,
      supplier,
      name: '=CMD("calc")',
      sku: 'CSV-INJ-1',
      quantity: 5,
      reorderLevel: 10,
    });

    const invRes = await request(app).get('/api/v1/reports/inventory');
    expect(invRes.status).toBe(200);
    expect(invRes.body.data.rows).toHaveLength(1);

    const lowRes = await request(app).get('/api/v1/reports/low-stock');
    expect(lowRes.status).toBe(200);
    expect(lowRes.body.data.rows).toHaveLength(1);

    const csvRes = await request(app).get('/api/v1/reports/export?type=inventory&format=csv');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    // Formula-leading '=' must be prefixed with single quote inside CSV cell
    expect(csvRes.text).toContain('"\'=CMD(""calc"")"');
  });

  test('System endpoints, unknown routes (404), malformed JSON (400), and DB outage (503)', async () => {
    const healthRes = await request(app).get('/api/v1/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.database.connected).toBe(true);
    expect(healthRes.body.data.database.transactionsSupported).toBe(true);

    const docsJsonRes = await request(app).get('/api/v1/docs.json');
    expect(docsJsonRes.status).toBe(200);
    expect(docsJsonRes.body.openapi).toBe('3.0.3');

    const unknownApi = await request(app).get('/api/v1/does-not-exist');
    expect(unknownApi.status).toBe(404);
    expect(unknownApi.body.success).toBe(false);

    const badJson = await request(app)
      .post('/api/v1/categories')
      .set('Content-Type', 'application/json')
      .send('{"name": ');
    expect(badJson.status).toBe(400);

    // Simulate database disconnection -> 503 Service Unavailable
    await mongoose.disconnect();
    const downRes = await request(app).get('/api/v1/products');
    expect(downRes.status).toBe(503);
    expect(downRes.body.success).toBe(false);

    // Reconnect for clean teardown
    await connectTestDb();
  });
});
