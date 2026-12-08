const ApiError = require('../utils/ApiError');

function notFoundHandler(req, res, next) {
  next(ApiError.notFound(`API endpoint not found: ${req.method} ${req.originalUrl}`));
}

module.exports = notFoundHandler;
