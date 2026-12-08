const crypto = require('crypto');
const IdempotencyRecord = require('../models/IdempotencyRecord');
const ApiError = require('../utils/ApiError');

function computeRequestHash(payload) {
  return crypto.createHash('sha256').update(JSON.stringify(payload || {})).digest('hex');
}

/**
 * Idempotency middleware for stock-in and stock-out endpoints.
 * Supports `Idempotency-Key` header or `req.body.idempotencyKey`.
 */
async function handleIdempotency(req, res, next) {
  const key = (req.get('Idempotency-Key') || req.body?.idempotencyKey || '').trim();
  if (!key) {
    return next();
  }

  if (key.length > 128) {
    return next(
      ApiError.badRequest('Invalid Idempotency-Key', [
        { field: 'idempotencyKey', message: 'Idempotency key cannot exceed 128 characters' },
      ])
    );
  }

  const requestHash = computeRequestHash({
    method: req.method,
    path: req.baseUrl + req.path,
    body: req.body,
  });

  try {
    const existing = await IdempotencyRecord.findOne({ key }).lean();
    if (existing) {
      if (existing.requestHash !== requestHash) {
        return next(
          ApiError.conflict('Idempotency key was already used with a different request payload', [
            { field: 'idempotencyKey', message: 'Payload mismatch for idempotency key' },
          ])
        );
      }
      res.setHeader('X-Idempotent-Replay', 'true');
      return res.status(200).json(existing.responseBody);
    }

    req.idempotencyContext = {
      key,
      method: req.method,
      path: req.baseUrl + req.path,
      requestHash,
      save: async (statusCode, responseBody) => {
        await IdempotencyRecord.updateOne(
          { key },
          {
            $setOnInsert: {
              key,
              method: req.method,
              path: req.baseUrl + req.path,
              requestHash,
              statusCode,
              responseBody,
              createdAt: new Date(),
            },
          },
          { upsert: true }
        );
      },
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  handleIdempotency,
  computeRequestHash,
};
