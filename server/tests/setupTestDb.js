const mongoose = require('mongoose');
const { assertIsolatedTestUri } = require('./testDbSafety');
const { connectDB, disconnectDB, isTransactionSupported } = require('../src/config/db');
const Category = require('../src/models/Category');
const Supplier = require('../src/models/Supplier');
const Product = require('../src/models/Product');

async function connectTestDb() {
  process.env.NODE_ENV = 'test';
  const uri =
    process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27019/nexstock_test?replicaSet=rs0-test';
  await connectDB(assertIsolatedTestUri(uri));
  if (!isTransactionSupported()) {
    await disconnectDB();
    throw new Error('NexSTOCK integration tests require an isolated MongoDB replica set.');
  }
  return { transactionsSupported: isTransactionSupported() };
}

async function clearTestDb() {
  if (mongoose.connection.readyState !== 1) return;
  if (!/^nexstock_test(?:_[a-zA-Z0-9-]+)?$/.test(mongoose.connection.name)) {
    throw new Error('Refusing to clear a database that is not explicitly named NexSTOCK test.');
  }
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

async function disconnectTestDb() {
  await disconnectDB();
}

async function createBaseFixtures() {
  const category = await Category.create({
    name: 'Test Electronics',
    description: 'Hardware test category',
    icon: 'bi-cpu',
    color: '#10B981',
  });

  const supplier = await Supplier.create({
    name: 'Test Vendor',
    companyName: 'Test Vendor Corp',
    contactPerson: 'Alice Smith',
    email: 'alice@testvendor.example.com',
    mobile: '+1-555-010-2000',
    city: 'Seattle',
    country: 'United States',
    status: 'active',
  });

  return { category, supplier };
}

async function createSampleProduct(overrides = {}) {
  const { category, supplier } =
    overrides.category && overrides.supplier
      ? { category: overrides.category, supplier: overrides.supplier }
      : await createBaseFixtures();

  const product = await Product.create({
    name: overrides.name || 'Test Laptop Pro',
    sku: overrides.sku || `SKU-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    description: 'Sample test product',
    category: category._id || category,
    supplier: supplier._id || supplier,
    purchasePrice: overrides.purchasePrice ?? 500,
    sellingPrice: overrides.sellingPrice ?? 800,
    quantity: overrides.quantity ?? 15,
    reorderLevel: overrides.reorderLevel ?? 5,
    unit: overrides.unit || 'pcs',
    status: overrides.status || 'active',
  });

  return { product, category, supplier };
}

module.exports = {
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
  createBaseFixtures,
  createSampleProduct,
};
