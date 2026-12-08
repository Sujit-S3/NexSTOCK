const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const apiLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.isTest ? 10000 : env.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many requests. Please slow down and try again shortly.',
      errors: [{ field: 'rateLimit', message: 'Rate limit exceeded' }],
    });
  },
});

const writeLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.isTest ? 5000 : env.writeRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many write requests. Please try again later.',
      errors: [{ field: 'rateLimit', message: 'Write rate limit exceeded' }],
    });
  },
});

module.exports = {
  apiLimiter,
  writeLimiter,
};
