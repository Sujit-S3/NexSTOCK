const request = require('supertest');
const app = require('../src/app');
const {
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
  createBaseFixtures,
  createSampleProduct,
} = require('./setupTestDb');

describe('Categories & Suppliers API', () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  test('Category full CRUD lifecycle and dependency protection', async () => {
    const createRes = await request(app).post('/api/v1/categories').send({
      name: 'Edge Devices',
      description: 'IoT sensors and hubs',
      icon: 'bi-cpu',
      color: '#10B981',
    });
    expect(createRes.status).toBe(201);
    const catId = createRes.body.data._id;
    expect(createRes.body.data.slug).toBe('edge-devices');

    // Duplicate category conflict
    const dupRes = await request(app).post('/api/v1/categories').send({ name: 'Edge Devices' });
    expect(dupRes.status).toBe(409);

    // List & Get
    const listRes = await request(app).get('/api/v1/categories');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    const getRes = await request(app).get(`/api/v1/categories/${catId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.category.name).toBe('Edge Devices');

    // Update
    const updRes = await request(app)
      .put(`/api/v1/categories/${catId}`)
      .send({ name: 'Edge Compute Devices' });
    expect(updRes.status).toBe(200);
    expect(updRes.body.data.slug).toBe('edge-compute-devices');

    // Delete without references succeeds
    const delRes = await request(app).delete(`/api/v1/categories/${catId}`);
    expect(delRes.status).toBe(200);

    // Delete with linked product is blocked (409)
    const { category, supplier } = await createBaseFixtures();
    await createSampleProduct({ category, supplier });
    const blockedDel = await request(app).delete(`/api/v1/categories/${category._id}`);
    expect(blockedDel.status).toBe(409);
  });

  test('Supplier full CRUD lifecycle, validation, and dependency protection', async () => {
    const badRes = await request(app).post('/api/v1/suppliers').send({
      name: 'Bad',
      companyName: 'Bad Co',
      contactPerson: 'Nobody',
      email: 'not-an-email',
      mobile: '12',
      city: 'NYC',
      country: 'US',
    });
    expect(badRes.status).toBe(422);

    const createRes = await request(app).post('/api/v1/suppliers').send({
      name: 'Global Supply',
      companyName: 'Global Supply Ltd.',
      contactPerson: 'Jane Doe',
      email: 'jane@globalsupply.example.com',
      mobile: '+1-212-555-0190',
      city: 'New York',
      country: 'United States',
    });
    expect(createRes.status).toBe(201);
    const supId = createRes.body.data._id;

    // Update
    const updRes = await request(app).put(`/api/v1/suppliers/${supId}`).send({ city: 'Boston' });
    expect(updRes.status).toBe(200);
    expect(updRes.body.data.city).toBe('Boston');

    // Delete without products succeeds
    const delRes = await request(app).delete(`/api/v1/suppliers/${supId}`);
    expect(delRes.status).toBe(200);

    // Delete with linked product fails with 409
    const { category, supplier } = await createBaseFixtures();
    await createSampleProduct({ category, supplier });
    const blockedDel = await request(app).delete(`/api/v1/suppliers/${supplier._id}`);
    expect(blockedDel.status).toBe(409);
  });
});
