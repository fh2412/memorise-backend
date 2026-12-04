// apps/component-a/domain/errors/customErrors.js

class AppError extends Error {
    /**
     * @param {string} message  Safe, user-facing message (4xx messages are returned to the client)
     * @param {number} status   HTTP status code
     * @param {object} [options]
     * @param {string} [options.code]   Stable machine-readable identifier for the frontend (e.g. 'STORAGE_FULL')
     * @param {*}      [options.cause]  Underlying error or plain object, e.g. { code: 'auth/id-token-expired' }
     */
    constructor(message, status, { code, cause } = {}) {
      super(message, cause !== undefined ? { cause } : undefined);
      this.name = this.constructor.name;
      this.status = status;
      this.isOperational = true;
      if (code) this.code = code;
      Error.captureStackTrace?.(this, this.constructor);
    }
  }
  
  class ValidationError extends AppError {
    constructor(message, options = {}) {
      super(message, 400, { code: 'VALIDATION_ERROR', ...options });
    }
  }
  
  class AuthenticationError extends AppError {
    constructor(message, options = {}) {
      super(message, 401, { code: 'UNAUTHENTICATED', ...options });
    }
  }
  
  class ForbiddenError extends AppError {
    constructor(message = 'Forbidden', options = {}) {
      super(message, 403, { code: 'FORBIDDEN', ...options });
    }
  }
  
  class NotFoundError extends AppError {
    constructor(message = 'Not found', options = {}) {
      super(message, 404, { code: 'NOT_FOUND', ...options });
    }
  }
  
  class ConflictError extends AppError {
    constructor(message = 'Resource already exists', options = {}) {
      super(message, 409, { code: 'ALREADY_EXISTS', ...options });
    }
  }
  
  module.exports = {
    AppError,
    ValidationError,
    AuthenticationError,
    ForbiddenError,
    NotFoundError,
    ConflictError,
  };