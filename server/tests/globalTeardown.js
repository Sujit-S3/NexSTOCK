const fs = require('fs');
const path = require('path');

const TMP_ROOT = path.resolve(__dirname, '../../tmp-replset');
const PID_FILE = path.join(TMP_ROOT, 'mongod.pid');

module.exports = async function globalTeardown() {
  let pid = global.__NEXSTOCK_MONGOD_PID__;
  if (!pid && fs.existsSync(PID_FILE)) {
    pid = parseInt(fs.readFileSync(PID_FILE, 'utf8'), 10);
  }

  if (pid) {
    try {
      process.kill(pid);
    } catch {
      // Ignore if already exited
    }
    await new Promise((r) => setTimeout(r, 700));
  }

  try {
    fs.rmSync(TMP_ROOT, { recursive: true, force: true });
  } catch {
    // Ignore transient Windows handle release delay
  }
};
