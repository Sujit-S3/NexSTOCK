const ApiError = require('../utils/ApiError');
const env = require('../config/env');
const { sendError } = require('../utils/apiResponse');

function formatDuplicateKeyError(err) {
  const keyValue = err.keyValue || {};
  const field = Object.keys(keyValue)[0] || 'resource';
  const value = keyValue[field];

  const fieldMessages = {
    sku: `SKU "${value}" already exists`,
    email: `Email "${value}" is already registered`,
    slug: `A category with a similar name/slug ("${value}") already exists`,
    name: `${field} "${value}" already exists`,
    reference: `Transaction reference "${value}" already exists`,
  };

  return ApiError.conflict('Duplicate resource conflict', [
    {
      field,
      message: fieldMessages[field] || `${field} already exists`,
    },
  ]);
}

function errorHandler(err, req, res, _next) {
  let normalized = err;

  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    normalized = ApiError.badRequest('Malformed JSON request body', [
      { field: 'body', message: 'Request body contains invalid JSON syntax' },
    ]);
  } else if (err.type === 'entity.too.large') {
    normalized = new ApiError(413, 'Request payload exceeds maximum allowed size');
  } else if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((item) => ({
      field: item.path || 'field',
      message: item.message,
    }));
    normalized = ApiError.unprocessable('Validation failed', errors);
  } else if (err.name === 'CastError') {
    normalized = ApiError.badRequest(`Invalid identifier format for ${err.path || 'id'}`, [
      { field: err.path || 'id', message: 'Invalid MongoDB ObjectId format' },
    ]);
  } else if (err.code === 11000) {
    normalized = formatDuplicateKeyError(err);
  } else if (
    err.name === 'MongoServerSelectionError' ||
    err.name === 'MongoNetworkError' ||
    err.name === 'MongoNotConnectedError'
  ) {
    normalized = ApiError.serviceUnavailable(
      'Database service is temporarily unavailable. Please try again shortly.'
    );
  } else if (
    err.code === 112 || // WriteConflict
    err.hasErrorLabel?.('TransientTransactionError')
  ) {
    normalized = ApiError.conflict(
      'Concurrent stock modification conflict detected. Please retry the operation.',
      [{ field: 'transaction', message: 'Write conflict during atomic stock update' }]
    );
  } else if (!(err instanceof ApiError)) {
    normalized = new ApiError(
      err.statusCode || 500,
      env.isProduction ? 'An unexpected server error occurred' : err.message || 'Internal server error'
    );
  }

  if (!env.isTest && normalized.statusCode >= 500) {
    console.error(`[NexSTOCK Error] ${req.method} ${req.originalUrl}:`, err.message);
  }

  return sendError(res, {
    statusCode: normalized.statusCode || 500,
    message: normalized.message,
    errors: normalized.errors,
  });
}

module.exports = errorHandler;
