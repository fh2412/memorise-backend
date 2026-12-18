const logger = require('../logger');

// mysql2 puts the offending VALUE into err.message for duplicate keys
// (e.g. "Duplicate entry 'jane@example.com' for key ..."). Never log or return that.
// Services should still handle ER_DUP_ENTRY themselves where the UX needs a specific message.
const normalizeDbError = (err) => {
  if (err && err.type === 'entity.parse.failed') {
    const safe = new Error('Malformed JSON body'); safe.status = 400; safe.code = 'INVALID_JSON'; return safe;
  }
  if (err && err.code === 'ER_DUP_ENTRY') {
    const safe = new Error('Resource already exists');
    safe.status = 409;
    safe.code = 'ALREADY_EXISTS';
    safe.cause = { code: 'ER_DUP_ENTRY' }; // plain object: only the code, not the original error
    return safe;
  }
  return err;
};

const getStatus = (err) => {
  const status = err.status || err.statusCode; // body-parser uses both
  return Number.isInteger(status) && status >= 400 && status < 600 ? status : 500;
};

const formatErrorResponse = (err, status, isProduction) => {
  const isClientError = status < 500;

  const errorResponse = {
    // 4xx messages are written for the user; 5xx messages may contain internals
    message: isClientError || !isProduction ? (err.message || 'Request failed') : 'Internal Server Error',
  };
  if (isClientError && typeof err.code === 'string') errorResponse.code = err.code;
  if (!isProduction) errorResponse.stack = err.stack;

  return errorResponse;
};

 
const errorHandler = (rawErr, req, res, next) => {
  // Response already started: let Express close the connection
  if (res.headersSent) return next(rawErr);

  const err = normalizeDbError(rawErr);

  const isProduction = process.env.NODE_ENV === 'production';
  const status = getStatus(err);

  // Deliberately NOT logged: body, query string, headers (passwords, tokens, personal data).
  const context = {
    status,
    method: req.method,
    path: req.originalUrl.split('?')[0],
  };

  if (status >= 500) {
    // ERROR + stack -> Error Reporting
    logger.error({ err, ...context }, err.message || 'Unhandled error');
  } else {
    // 4xx is expected traffic: WARNING, no stack, not reported as an error group
    logger.warn(
      {
        ...context,
        code: err.code,
        // e.g. Firebase 'auth/id-token-expired' when the auth middleware sets err.cause
        causeCode: err.cause && err.cause.code,
      },
      err.message || 'Request rejected'
    );
  }

  res.status(status).json(formatErrorResponse(err, status, isProduction));
};

module.exports = errorHandler;