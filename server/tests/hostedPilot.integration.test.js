const request = require('supertest');
const https = require('https');
const net = require('net');
const { randomBytes } = require('crypto');
const { mkdtempSync, readFileSync, rmSync } = require('fs');
const { tmpdir } = require('os');
const { join } = require('path');
const { execFileSync, spawn } = require('child_process');

let app;
let server;
let fixture;
let origin;
let setup;
let Product;
const username = 'fixture-owner';
const password = randomBytes(32).toString('base64url');
const saved = { ...process.env };

beforeAll(async () => {
  fixture = mkdtempSync(join(tmpdir(), 'nexstock-pilot-test-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes',
    '-keyout', join(fixture, 'key.pem'), '-out', join(fixture, 'cert.pem'),
    '-days', '1', '-subj', '/CN=localhost'], { stdio: 'ignore' });
  server = https.createServer({
    key: readFileSync(join(fixture, 'key.pem')),
    cert: readFileSync(join(fixture, 'cert.pem')),
  }, (req, res) => app(req, res));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = 'https://127.0.0.1:' + server.address().port;
  // Isolated synthetic configuration, never used for an outbound DB connection.
  Object.assign(process.env, {
    NODE_ENV: 'production',
    NEXSTOCK_HOSTED_PILOT: 'enabled',
    PILOT_ORIGIN: origin,
    PILOT_USERNAME: username,
    PILOT_PASSWORD: password,
    MONGODB_URI: 'mongodb+srv://fixture:fixture@cluster.mongodb.net/nexstock_pilot',
    MONGODB_REQUIRE_TRANSACTIONS: 'true',
    ALLOW_SEED_RESET: 'false',
  });
  app = require('../src/app');
  setup = require('./setupTestDb');
  Product = require('../src/models/Product');
  // Uses the existing strict loopback-only test URI validator and real replica.
  await setup.connectTestDb();
}, 30000);

afterAll(async () => {
  if (setup) await setup.disconnectTestDb();
  if (server) await new Promise((resolve) => server.close(resolve));
  if (fixture) rmSync(fixture, { recursive: true, force: true });
  for (const key of Object.keys(process.env)) {
    if (!(key in saved)) delete process.env[key];
  }
  Object.assign(process.env, saved);
});
beforeEach(async () => { await setup.clearTestDb(); });

const secure = (req) => req.set('X-Forwarded-Proto', 'https');
const owner = (req) => secure(req).auth(username, password);

test('public readiness is minimal; all pages, data, docs, and writes require real owner authentication', async () => {
  const readiness = await request(app).get('/health/ready');
  expect(readiness.status).toBe(200);
  expect(readiness.body).toEqual({ ready: true });
  for (const endpoint of ['/', '/assets/logo.svg', '/api/v1/health', '/api/v1/docs.json',
    '/api/v1/suppliers', '/api/v1/products', '/api/v1/reports/inventory']) {
    const response = await secure(request(app).get(endpoint));
    expect(response.status).toBe(401);
    expect(response.headers['www-authenticate']).toContain('Basic');
    expect(response.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(response.headers['cache-control']).toBe('no-store');
  }
  expect((await request(app).get('/')).status).toBe(426);
  expect((await secure(request(app).get('/')).auth(username, 'wrong')).status).toBe(401);
  expect((await owner(request(app).get('/'))).status).toBe(200);
  expect((await owner(request(app).get('/api/v1/docs.json'))).status).toBe(200);
});

test('unauthenticated and cross-origin writes cannot mutate stock; authorized same-origin writes preserve ACID', async () => {
  const { product } = await setup.createSampleProduct({ quantity: 10 });
  const endpoint = '/api/v1/transactions/stock-in';
  const body = { product: String(product._id), quantity: 3, reason: 'Synthetic test' };
  expect((await secure(request(app).post(endpoint)).set('Origin', origin).send(body)).status).toBe(401);
  expect((await owner(request(app).post(endpoint)).send(body)).status).toBe(403);
  expect((await owner(request(app).post(endpoint)).set('Origin', 'https://other.example').send(body)).status).toBe(403);
  expect((await Product.findById(product._id)).quantity).toBe(10);
  const result = await owner(request(app).post(endpoint)).set('Origin', origin)
    .set('Idempotency-Key', 'owner-fixture').send(body);
  expect(result.status).toBe(201);
  expect(result.body.data.updatedStock).toBe(13);
  expect((await Product.findById(product._id)).quantity).toBe(13);
});

// This real Chromium test uses the browser's HTTP auth challenge, not a
// client-side token or an injected Authorization header. All credentials and
// database fixtures are generated solely for this disposable integration test.
test('owner signs in through Chromium and performs same-origin inventory mutation', async () => {
  const executable = process.env.NEXSTOCK_CHROME;
  if (!executable) {
    if (process.env.CI) throw new Error('CI must supply Chrome for browser acceptance.');
    return; // local optional, CI mandatory
  }
  const { product } = await setup.createSampleProduct({ quantity: 10 });
  const profile = join(fixture, 'chrome-profile');
  const portServer = net.createServer();
  await new Promise(resolve => portServer.listen(0, '127.0.0.1', resolve));
  const port = portServer.address().port;
  await new Promise(resolve => portServer.close(resolve));
  const child = spawn(executable, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage',
    '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--ignore-certificate-errors', '--remote-debugging-port=' + port, '--remote-debugging-address=127.0.0.1',
    '--user-data-dir=' + profile, '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let diagnostic = '';
  child.stderr.on('data', chunk => { diagnostic = (diagnostic + chunk.toString()).slice(-2500); });
  child.on('error', error => { diagnostic = error.message; });
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let socket;
  try {
    let pages;
    for (let i = 0; i < 150 && !pages; i++) {
      try {
        const response = await globalThis.fetch('http://127.0.0.1:' + port + '/json/list');
        const targets = await response.json();
        if (Array.isArray(targets) && targets.some(p => p.type === 'page')) pages = targets;
      } catch { /* browser is still starting */ }
      if (!pages) await sleep(100);
      if (child.exitCode !== null || child.signalCode !== null) break;
    }
    if (!pages) throw new Error('Chrome DevTools failed to start: ' + diagnostic);
    socket = new globalThis.WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    let sequence = 0;
    let challenges = 0;
    const pending = new Map();
    const command = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++sequence;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
    socket.addEventListener('message', ({ data }) => {
      const msg = JSON.parse(data);
      const waiter = pending.get(msg.id);
      if (waiter) {
        pending.delete(msg.id);
        if (msg.error) waiter.reject(new Error(msg.error.message));
        else waiter.resolve(msg.result);
      }
      if (msg.method === 'Fetch.requestPaused') {
        command('Fetch.continueRequest', { requestId: msg.params.requestId }).catch(() => {});
      }
      if (msg.method === 'Fetch.authRequired') {
        const challenge = msg.params.authChallenge;
        const allowed = challenge.source === 'Server' && challenge.origin === origin && challenges++ < 5;
        command('Fetch.continueWithAuth', {
          requestId: msg.params.requestId,
          authChallengeResponse: allowed ?
            { response: 'ProvideCredentials', username, password } : { response: 'CancelAuth' },
        }).catch(() => {});
      }
    });
    await command('Fetch.enable', { handleAuthRequests: true, patterns: [{ urlPattern: origin + '/*' }] });
    await command('Page.enable');
    await command('Page.navigate', { url: origin });
    const evaluate = async (expression) => {
      const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error('Browser JavaScript evaluation failed');
      return result.result.value;
    };
    let loaded = false;
    for (let i = 0; i < 100 && !loaded; i++) {
      try { loaded = await evaluate("Boolean(document.querySelector('#page-container')?.textContent.includes('Operations Command Center'))"); }
      catch { /* navigation context may still be changing */ }
      if (!loaded) await sleep(200);
    }
    expect(loaded).toBe(true);
    expect(challenges).toBeGreaterThan(0);
    const result = await evaluate(`(async () => {
      const res = await fetch('/api/v1/transactions/stock-in', { method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'browser-fixture' },
        body: JSON.stringify({ product: '${product._id}', quantity: 4, reason: 'Browser fixture' }) });
      return { status: res.status, updatedStock: (await res.json()).data?.updatedStock };
    })()`);
    expect(result).toEqual({ status: 201, updatedStock: 14 });
    expect((await Product.findById(product._id)).quantity).toBe(14);
  } finally {
    if (socket) socket.close();
    child.kill();
    await new Promise((resolve) => {
      if (!child.pid || child.exitCode !== null || child.signalCode !== null) resolve();
      else child.once('exit', resolve);
    });
  }
}, 60000);
