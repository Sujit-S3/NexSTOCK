const fs = require('fs');

module.exports = async function globalTeardown() {
  const child = global.__NEXSTOCK_MONGOD_CHILD__;
  const dbPath = global.__NEXSTOCK_MONGOD_DB_PATH__;
  if (child && child.pid && child.exitCode === null && child.signalCode === null) {
    await new Promise((resolve) => {
      child.once('exit', resolve);
      child.kill();
    });
  }
  if (dbPath) fs.rmSync(dbPath, { recursive: true, force: true });
};
