const fs = require('fs');
const path = require('path');
const net = require('net');
const cleanup = require('./globalTeardown');
const { spawn } = require('child_process');
const mongoose = require('mongoose');
const { assertIsolatedTestUri } = require('./testDbSafety');

const WINDOWS_MONGOD = 'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe';
const MONGOD_BIN =
  process.env.MONGOD_BIN || (fs.existsSync(WINDOWS_MONGOD) ? WINDOWS_MONGOD : 'mongod');
const TMP_ROOT = path.resolve(__dirname, '../../tmp-replset');

const REPL_SET_NAME = 'rs0-test';

async function availablePort() {
  const listener = net.createServer();
  return new Promise((resolve, reject) => {
    listener.once('error', reject);
    listener.listen(0, '127.0.0.1', () => {
      const port = listener.address().port;
      listener.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

async function waitForPrimary(uri, port, child, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error('Local test mongod exited before becoming ready.');
    }
    let conn;
    try {
      conn = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 1000 }).asPromise();
      const admin = conn.db.admin();
      try {
        const status = await admin.command({ replSetGetStatus: 1 });
        if (status.ok === 1 && status.members?.some((m) => m.stateStr === 'PRIMARY')) {
          return;
        }
      } catch (err) {
        if (err.codeName === 'NotYetInitialized' || err.code === 94) {
          await admin.command({
            replSetInitiate: {
              _id: REPL_SET_NAME,
              members: [{ _id: 0, host: `127.0.0.1:${port}` }],
            },
          });
        }
      }
    } catch {
      // Wait until mongod accepts connections
    } finally {
      if (conn) await conn.close();
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Timed out waiting for isolated MongoDB test replica set');
}

module.exports = async function globalSetup() {
  process.env.NODE_ENV = 'test';
  if (process.env.MONGODB_TEST_URI) {
    process.env.MONGODB_TEST_URI = assertIsolatedTestUri(process.env.MONGODB_TEST_URI);
    return;
  }

  const binaryOnPath = (process.env.PATH || '')
    .split(path.delimiter)
    .some((dir) =>
      fs.existsSync(path.join(dir, process.platform === 'win32' ? 'mongod.exe' : 'mongod'))
    );
  if (fs.existsSync(MONGOD_BIN) || (MONGOD_BIN === 'mongod' && binaryOnPath)) {
    const port = await availablePort();
    fs.mkdirSync(TMP_ROOT, { recursive: true });
    const dbPath = fs.mkdtempSync(path.join(TMP_ROOT, 'db-'));
    global.__NEXSTOCK_MONGOD_DB_PATH__ = dbPath;
    const child = spawn(
      MONGOD_BIN,
      [
        '--port',
        String(port),
        '--dbpath',
        dbPath,
        '--replSet',
        REPL_SET_NAME,
        '--bind_ip',
        '127.0.0.1',
        '--quiet',
      ],
      { stdio: 'ignore', detached: false }
    );

    global.__NEXSTOCK_MONGOD_CHILD__ = child;
    try {
      await new Promise((resolve, reject) => {
        child.once('spawn', resolve);
        child.once('error', reject);
      });
      const directUri = `mongodb://127.0.0.1:${port}/admin?directConnection=true`;
      await waitForPrimary(directUri, port, child);
    } catch (error) {
      await cleanup();
      throw error;
    }

    process.env.MONGODB_TEST_URI = `mongodb://127.0.0.1:${port}/nexstock_test?replicaSet=${REPL_SET_NAME}`;
  } else {
    throw new Error(
      'No local mongod executable found. Set MONGOD_BIN or MONGODB_TEST_URI to an isolated local test replica set; use npm run test:unit for database-free checks.'
    );
  }
};
