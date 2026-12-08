const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const mongoose = require('mongoose');

const MONGOD_BIN = 'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe';
const TMP_ROOT = path.resolve(__dirname, '../../tmp-replset');
const PID_FILE = path.join(TMP_ROOT, 'mongod.pid');
const TEST_PORT = 27019;
const REPL_SET_NAME = 'rs0-test';

async function waitForPrimary(uri, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const conn = await mongoose
        .createConnection(uri, { serverSelectionTimeoutMS: 1000 })
        .asPromise();
      const admin = conn.db.admin();
      try {
        const status = await admin.command({ replSetGetStatus: 1 });
        if (status.ok === 1 && status.members?.some((m) => m.stateStr === 'PRIMARY')) {
          await conn.close();
          return;
        }
      } catch (err) {
        if (err.codeName === 'NotYetInitialized' || err.code === 94) {
          await admin.command({
            replSetInitiate: {
              _id: REPL_SET_NAME,
              members: [{ _id: 0, host: `127.0.0.1:${TEST_PORT}` }],
            },
          });
        }
      }
      await conn.close();
    } catch {
      // Wait until mongod accepts connections
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Timed out waiting for isolated MongoDB test replica set');
}

module.exports = async function globalSetup() {
  process.env.NODE_ENV = 'test';
  const dbPath = path.join(TMP_ROOT, `db-${TEST_PORT}`);
  fs.rmSync(TMP_ROOT, { recursive: true, force: true });
  fs.mkdirSync(dbPath, { recursive: true });

  if (fs.existsSync(MONGOD_BIN)) {
    const child = spawn(
      MONGOD_BIN,
      [
        '--port',
        String(TEST_PORT),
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

    fs.writeFileSync(PID_FILE, String(child.pid));
    global.__NEXSTOCK_MONGOD_PID__ = child.pid;

    const directUri = `mongodb://127.0.0.1:${TEST_PORT}/admin?directConnection=true`;
    await waitForPrimary(directUri);

    process.env.MONGODB_TEST_URI = `mongodb://127.0.0.1:${TEST_PORT}/nexstock_test?replicaSet=${REPL_SET_NAME}`;
  } else {
    process.env.MONGODB_TEST_URI =
      process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/nexstock_test';
  }
};
