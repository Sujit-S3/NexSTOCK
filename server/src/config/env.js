const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parseCsv = (value, fallback = []) => {
  if (!value) return fallback;
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: parseInt(process.env.PORT, 10) || 5000,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nexstock',
  mongodbTestUri: process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27018/nexstock_test',
  requireTransactions: process.env.MONGODB_REQUIRE_TRANSACTIONS === 'true',
  allowSeedReset: process.env.ALLOW_SEED_RESET === 'true',
  corsOrigins: parseCsv(process.env.CORS_ORIGIN, [
    'http://localhost:5000',
    'http://127.0.0.1:5000',
  ]),
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX, 10) || 300,
  writeRateLimitMax: parseInt(process.env.WRITE_RATE_LIMIT_MAX, 10) || 120,
  bodyLimit: process.env.BODY_LIMIT || '1mb',
};

module.exports = env;
