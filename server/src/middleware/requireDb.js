const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

function requireDatabase(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return next(
      ApiError.serviceUnavailable(
        'Database connection is currently unavailable. Please try again later.',
        [{ field: 'database', message: 'MongoDB is disconnected' }]
      )
    );
  }
  return next();
}

module.exports = requireDatabase;
