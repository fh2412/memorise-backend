// httpError.js
const { AppError } = require('./customErrors');

/**
 * Kept for backwards compatibility. Prefer the specific error classes
 * (ValidationError, NotFoundError, ...) or AppError in new code.
 */
const httpError = (status, message, code) =>
  new AppError(message, status, { code });

module.exports = { httpError };