const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Validate request using express-validator rules.
 * Returns 400 Bad Request when only path parameter IDs fail, and 422 Unprocessable Entity
 * for body/query schema validation errors.
 */
function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const rawErrors = result.array({ onlyFirstError: true });
  const onlyParamErrors = rawErrors.every((err) => err.location === 'params');
  const errors = rawErrors.map((err) => ({
    field: err.path || err.param || 'body',
    message: err.msg,
  }));

  if (onlyParamErrors) {
    return next(ApiError.badRequest('Invalid resource identifier', errors));
  }

  return next(ApiError.unprocessable('Validation failed', errors));
}

module.exports = validateRequest;
