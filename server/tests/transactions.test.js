const request = require('supertest');
const app = require('../src/app');
const Product = require('../src/models/Product');
const InventoryTransaction = require('../src/models/InventoryTransaction');
const transactionService = require('../src/services/transactionService');
const { isTransactionSupported } = require('../src/config/db');
const {
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
  createSampleProduct,
} = require('./setupTestDb');

describe('Inventory Transactions, Concurrency & ACID Rollback', () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  test('Stock-in and Stock-out update product quantity atomically and log audit records', async () => {
    const { product } = await createSampleProduct({ quantity: 10, purchasePrice: 100 });

    const inRes = await request(app)
      .post('/api/v1/transactions/stock-in')
      .set('Idempotency-Key', 'test-in-001')
      .send({
        product: String(product._id),
        quantity: 15,
        unitCost: 95,
        reason: 'Supplier restock #PO-11',
      });

    expect(inRes.status).toBe(201);
    expect(inRes.body.data.previousStock).toBe(10);
    expect(inRes.body.data.updatedStock).toBe(25);

    const outRes = await request(app)
      .post('/api/v1/transactions/stock-out')
      .set('Idempotency-Key', 'test-out-001')
      .send({
        product: String(product._id),
        quantity: 8,
        reason: 'Order fulfillment #ORD-21',
      });

    expect(outRes.status).toBe(201);
    expect(outRes.body.data.previousStock).toBe(25);
    expect(outRes.body.data.updatedStock).toBe(17);

    const refreshed = await Product.findById(product._id);
    expect(refreshed.quantity).toBe(17);
  });

  test('Idempotency-Key prevents duplicate stock submissions and rejects mismatched payloads', async () => {
    const { product } = await createSampleProduct({ quantity: 10 });

    const payload = {
      product: String(product._id),
      quantity: 5,
      reason: 'Purchase order #PO-99',
    };

    const first = await request(app)
      .post('/api/v1/transactions/stock-in')
      .set('Idempotency-Key', 'idem-unique-key-1')
      .send(payload);
    expect(first.status).toBe(201);

    const replay = await request(app)
      .post('/api/v1/transactions/stock-in')
      .set('Idempotency-Key', 'idem-unique-key-1')
      .send(payload);
    expect(replay.status).toBe(200);
    expect(replay.headers['x-idempotent-replay']).toBe('true');

    const mismatch = await request(app)
      .post('/api/v1/transactions/stock-in')
      .set('Idempotency-Key', 'idem-unique-key-1')
      .send({ ...payload, quantity: 99 });
    expect(mismatch.status).toBe(409);

    const stored = await Product.findById(product._id);
    expect(stored.quantity).toBe(15);
  });

  test('Stock-out prevents negative inventory and rejects invalid quantities', async () => {
    const { product } = await createSampleProduct({ quantity: 4 });

    const exceedRes = await request(app).post('/api/v1/transactions/stock-out').send({
      product: String(product._id),
      quantity: 10,
      reason: 'Oversell attempt',
    });
    expect(exceedRes.status).toBe(400);

    const negRes = await request(app).post('/api/v1/transactions/stock-out').send({
      product: String(product._id),
      quantity: -2,
      reason: 'Negative attempt',
    });
    expect(negRes.status).toBe(422);

    const stored = await Product.findById(product._id);
    expect(stored.quantity).toBe(4);
  });

  test('Concurrent stock-out requests cannot cause overselling', async () => {
    const { product } = await createSampleProduct({ quantity: 5 });

    // Fire 10 simultaneous stock-out requests of 2 units each against available stock of 5
    const requests = Array.from({ length: 10 }, (_, idx) =>
      request(app)
        .post('/api/v1/transactions/stock-out')
        .send({
          product: String(product._id),
          quantity: 2,
          reason: `Concurrent order #${idx + 1}`,
        })
    );

    const responses = await Promise.all(requests);
    const succeeded = responses.filter((r) => r.status === 201);

    const stored = await Product.findById(product._id);
    const txCount = await InventoryTransaction.countDocuments({ product: product._id });

    expect(stored.quantity).toBeGreaterThanOrEqual(0);
    expect(stored.quantity).toBe(5 - succeeded.length * 2);
    expect(succeeded.length).toBeLessThanOrEqual(2);
    expect(txCount).toBe(succeeded.length);
  });

  test('MongoDB transaction failure rolls back product stock without partial updates', async () => {
    const { product } = await createSampleProduct({ quantity: 20 });

    // Confirm test DB supports real replica-set ACID transactions
    expect(isTransactionSupported()).toBe(true);

    await expect(
      transactionService.executeStockMovement({
        type: 'STOCK_OUT',
        productId: String(product._id),
        quantity: 7,
        reason: 'Simulated mid-transaction crash',
        simulateFailureHook: async () => {
          throw new Error('Simulated failure before commit');
        },
      })
    ).rejects.toThrow('Simulated failure before commit');

    const stored = await Product.findById(product._id);
    const txCount = await InventoryTransaction.countDocuments({ product: product._id });
    expect(stored.quantity).toBe(20);
    expect(txCount).toBe(0);
  });

  test('GET /transactions supports filtering and GET /transactions/:id retrieves audit details', async () => {
    const { product } = await createSampleProduct({ quantity: 10 });
    const created = await request(app).post('/api/v1/transactions/stock-in').send({
      product: String(product._id),
      quantity: 5,
      reason: 'Audit lookup test',
    });

    const txId = created.body.data._id;
    const listRes = await request(app).get('/api/v1/transactions?type=STOCK_IN');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    const detailRes = await request(app).get(`/api/v1/transactions/${txId}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.reason).toBe('Audit lookup test');
  });
});
