const { randomBytes } = require('crypto');
const { getHostedPilotConfig } = require('../src/config/hostedPilot');

const env = { isProduction: true, requireTransactions: true, allowSeedReset: false };
const source = {
  NEXSTOCK_HOSTED_PILOT: 'enabled',
  PILOT_USERNAME: 'fixture-owner',
  PILOT_PASSWORD: randomBytes(32).toString('base64url'),
  PILOT_ORIGIN: 'https://fixture.example',
  MONGODB_URI: 'mongodb+srv://fixture:fixture@cluster.mongodb.net/nexstock_pilot',
  MONGODB_REQUIRE_TRANSACTIONS: 'true',
  ALLOW_SEED_RESET: 'false',
};

test('local mode remains unchanged and hosted mode must be explicitly production', () => {
  expect(getHostedPilotConfig({ isProduction: false }, {})).toBeNull();
  expect(() => getHostedPilotConfig({ isProduction: false }, { RENDER: 'true' })).toThrow();
  expect(() => getHostedPilotConfig(env, {})).toThrow();
  expect(getHostedPilotConfig(env, source).origin).toBe(source.PILOT_ORIGIN);
});

test('production pilot rejects unsafe or missing settings before connection', () => {
  const invalid = [
    { PILOT_USERNAME: '' },
    { PILOT_PASSWORD: 'short' },
    { PILOT_ORIGIN: 'http://fixture.example' },
    { PILOT_ORIGIN: 'https://fixture.example/path' },
    { MONGODB_URI: 'mongodb://localhost/nexstock_pilot' },
    { MONGODB_URI: source.MONGODB_URI.replace('nexstock_pilot', 'production_other') },
    { MONGODB_URI: 'mongodb+srv://cluster.mongodb.net/nexstock_pilot' },
    { MONGODB_URI: source.MONGODB_URI + '?tls=false' },
    { MONGODB_URI: source.MONGODB_URI + '?tlsAllowInvalidCertificates=true' },
    { MONGODB_URI: source.MONGODB_URI + '?tlsInsecure=true' },
    { MONGODB_REQUIRE_TRANSACTIONS: 'false' },
    { ALLOW_SEED_RESET: 'true' },
  ];
  for (const item of invalid) expect(() => getHostedPilotConfig(env, { ...source, ...item })).toThrow();
});
