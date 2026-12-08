const mongoose = require('mongoose');
const env = require('./env');

let transactionsSupported = false;

/**
 * Inspect connected MongoDB server topology to determine whether multi-document
 * ACID transactions are supported (requires replica set or mongos).
 */
async function detectTransactionSupport() {
  try {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      transactionsSupported = false;
      return false;
    }
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    transactionsSupported = Boolean(hello.setName || hello.msg === 'isdbgrid');
    return transactionsSupported;
  } catch {
    transactionsSupported = false;
    return false;
  }
}

function isTransactionSupported() {
  return transactionsSupported;
}

async function connectDB(uri = env.mongodbUri) {
  if (mongoose.connection.readyState === 1) {
    await detectTransactionSupport();
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 20,
  });

  await detectTransactionSupport();

  if (!env.isTest) {
    console.log(
      `[NexSTOCK DB] Connected to ${conn.connection.host}:${conn.connection.port}/${conn.connection.name} (transactions: ${
        transactionsSupported ? 'replica-set ACID enabled' : 'standalone atomic fallback'
      })`
    );
    if (!transactionsSupported) {
      console.warn(
        '[NexSTOCK DB] MongoDB is running in standalone mode. Configure a replica set (replSet: rs0) for full multi-document ACID transactions.'
      );
    }
  }

  return conn.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    transactionsSupported = false;
  }
}

function getDbStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const state = states[mongoose.connection.readyState] || 'unknown';
  return {
    connected: mongoose.connection.readyState === 1,
    state,
    transactionsSupported,
    database: mongoose.connection.name || null,
  };
}

module.exports = {
  connectDB,
  disconnectDB,
  detectTransactionSupport,
  isTransactionSupported,
  getDbStatus,
};
