/**
 * Standardized JSON error handler for LifeOS API routes.
 * Maps Mongoose, duplicate-key, CastError, and JWT errors to consistent HTTP responses.
 */
const { redactForLog } = require('../utils/security');

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    return res.status(400).json({
      message: `Invalid ${err.path || 'ID'} format.`,
      code: 'INVALID_ID',
    });
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      message: details[0] || 'Validation failed.',
      details,
      code: 'VALIDATION_ERROR',
    });
  }

  // MongoDB duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'record';
    return res.status(409).json({
      message: `Duplicate value for ${field}.`,
      code: 'DUPLICATE_KEY',
    });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({
      message: 'Session invalid or expired. Please log in again.',
      code: 'AUTH_ERROR',
    });
  }

  const status = err.statusCode || err.status || 500;
  if (status >= 500) {
    console.error(`[API ERROR] ${req.method} ${req.originalUrl}:`, redactForLog(err.message));
  }

  return res.status(status).json({
    message: process.env.NODE_ENV === 'production' && status >= 500
      ? 'Internal Server Error'
      : (err.message || 'Internal Server Error'),
    code: err.code || (status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
  });
};

const notFoundHandler = (req, res) => {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
  });
};

module.exports = { errorHandler, notFoundHandler };
