const { createHash, timingSafeEqual } = require('crypto');
const rateLimit = require('express-rate-limit');
const { getDbStatus } = require('../config/db');

const fingerprint = (value) => createHash('sha256').update(value, 'utf8').digest();

function installHostedPilot(app, pilot) {
  const expected = fingerprint(`${pilot.username}:${pilot.password}`);

  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('X-Robots-Tag', 'noindex, nofollow');
    res.vary('Authorization');
    return next();
  });

  // Render health checks may use an internal HTTP probe. Expose only readiness,
  // never database identifiers, connection details or inventory data.
  app.get('/health/ready', (req, res) => {
    const db = getDbStatus();
    const ready = db.connected && db.transactionsSupported;
    res.status(ready ? 200 : 503).json({ ready });
  });

  // Bound failed sign-in attempts before serving any content or parsing bodies.
  app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
  }));

  app.use((req, res, next) => {
    if (!req.secure) return res.status(426).json({ success: false, message: 'HTTPS required.' });
    const raw = req.get('Authorization') || '';
    const match = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(raw);
    const provided = match ? Buffer.from(match[1], 'base64').toString('utf8') : '';
    if (!timingSafeEqual(expected, fingerprint(provided))) {
      res.set('WWW-Authenticate', 'Basic realm="NexSTOCK owner pilot", charset="UTF-8"');
      return res.status(401).json({ success: false, message: 'Owner credentials required.' });
    }

    // Basic credentials are browser-managed, so reject cross-origin requests
    // and require a matching Origin for every state-changing method.
    const origin = req.get('Origin');
    if ((origin && origin !== pilot.origin) ||
        (!['GET', 'HEAD'].includes(req.method) &&
          (origin !== pilot.origin || req.get('Sec-Fetch-Site') === 'cross-site'))) {
      return res.status(403).json({ success: false, message: 'Same-origin requests only.' });
    }
    return next();
  });
}

module.exports = { installHostedPilot };
