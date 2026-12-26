const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');

const env = require('./config/env');
const apiRoutes = require('./routes');
const { getHostedPilotConfig } = require('./config/hostedPilot');
const { installHostedPilot } = require('./middleware/hostedPilot');
const { apiLimiter } = require('./middleware/rateLimiter');
const { sanitizeInput } = require('./middleware/sanitize');
const notFoundHandler = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const pilot = getHostedPilotConfig(env);

app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: pilot ? ["'self'", 'https://cdn.jsdelivr.net'] : ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://cdn.jsdelivr.net',
          'https://fonts.googleapis.com',
        ],
        fontSrc: ["'self'", 'https://cdn.jsdelivr.net', 'https://fonts.gstatic.com', 'data:'],
        imgSrc: pilot ? ["'self'", 'data:', 'https:'] : ["'self'", 'data:', 'https:', 'http:'],
        connectSrc: pilot ? ["'self'"] : ["'self'", 'http://localhost:*', 'http://127.0.0.1:*'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

if (pilot) installHostedPilot(app, pilot);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin requests (no Origin header) and allowlisted origins
      if (!origin || (pilot ? origin === pilot.origin : env.corsOrigins.includes(origin))) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS policy'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Requested-With'],
  })
);

app.use(compression());
app.use(express.json({ limit: env.bodyLimit }));
app.use(express.urlencoded({ extended: true, limit: env.bodyLimit }));
app.use(sanitizeInput);

if (!env.isTest) {
  app.use(morgan(env.isProduction ? 'combined' : 'dev'));
}

// API routes
app.use('/api/v1', apiLimiter, apiRoutes);

// Unknown API routes return standardized 404 JSON
app.use('/api', notFoundHandler);

// Serve static NexSTOCK frontend from client/
const clientDir = path.resolve(__dirname, '../../client');
app.use(express.static(clientDir));

// SPA fallback for client-side routes (including custom 404 page handling)
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  return res.sendFile(path.join(clientDir, 'index.html'));
});

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
