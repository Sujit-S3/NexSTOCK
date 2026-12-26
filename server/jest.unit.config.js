const config = require('./jest.config');

module.exports = {
  ...config,
  globalSetup: undefined,
  globalTeardown: undefined,
  testMatch: ['**/tests/frontend.test.js', '**/tests/testDbSafety.test.js', '**/tests/hostedPilotConfig.test.js'],
};
