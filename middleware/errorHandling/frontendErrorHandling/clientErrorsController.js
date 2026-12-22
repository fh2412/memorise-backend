const express = require('express');
const rateLimit = require('express-rate-limit');
const { body, matchedData, validationResult } = require('express-validator');
const logger = require('../../../middleware/logger');
const optionalAuthenticate = require('./optionalAuth');
const { scrubText, stripUrl, trimStack } = require('./scrub');
const { resolveStack } = require('./sourceMapResolver');

const router = express.Router();

const REPORTED_ERROR_EVENT = 'type.googleapis.com/google.devtools.clouderrorreporting.v1beta1.ReportedErrorEvent';
const WEB_SERVICE = 'memorise-web';

const tooMany = (req, res) => res.status(429).json({ message: 'Too many reports' });

// Cheap flood guard for the whole endpoint (runs BEFORE token verification).
// Note: in-memory, so the limits apply per Cloud Run instance.
const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  keyGenerator: () => 'all',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: tooMany,
});

// Per user (if a valid token was sent) or per IP; anonymous reports get a stricter limit.
const clientErrorLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: (req) => (req.user ? 30 : 10),
  keyGenerator: (req) => (req.user ? `user:${req.user.uid}` : `ip:${req.ip}`),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: tooMany,
});

// Whitelist: only these fields are ever read from the body. userId and userAgent are
// deliberately NOT accepted from the client (taken from the verified token / request header).
const validateReport = [
  body('message').isString().trim().isLength({ min: 1, max: 1000 }),
  body('name').optional({ values: 'null' }).isString().trim().isLength({ max: 100 }),
  body('stack').optional({ values: 'null' }).isString().isLength({ max: 8000 }),
  body('route').optional({ values: 'null' }).isString().isLength({ max: 300 }),
  // becomes serviceContext.version, so keep it a plain token
  body('appVersion').optional({ values: 'null' }).isString().matches(/^[\w.+-]{1,64}$/),
  body('source').optional({ values: 'null' }).isIn(['error-handler', 'http', 'promise', 'chunk-load', 'other']),
  body('httpMethod').optional({ values: 'null' }).isIn(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
  body('httpUrl').optional({ values: 'null' }).isString().isLength({ max: 300 }),
  body('httpStatus').optional({ values: 'null' }).isInt({ min: 0, max: 599 }).toInt(),
];

/**
 * POST Report a frontend error
 * @route POST /api/client-errors
 * @description Receives errors from the Angular app and logs them as Error Reporting events
 *              for service `memorise-web`. Auth is optional (anonymous reports are allowed).
 * @returns 204 | 400 invalid payload | 429 rate limited
 */
router.post('/',
  globalLimiter,
  optionalAuthenticate,
  clientErrorLimiter,
  validateReport,
  async (req, res, next) => {
    if (!validationResult(req).isEmpty()) {
      const error = new Error('Invalid error report');
      error.status = 400;
      error.code = 'INVALID_ERROR_REPORT';
      return next(error);
    }

    const report = matchedData(req, { locations: ['body'], includeOptionals: false });

    const resolution = await resolveStack(trimStack(report.stack), report.appVersion);

    const name = scrubText(report.name) || 'Error';
    const message = scrubText(report.message);
    const stack = trimStack(scrubText(resolution.stack));
    const route = scrubText(stripUrl(report.route));

    // Error Reporting wants "<type>: <message>" followed by the stack in ONE string.
    // Chrome's stack already starts with that header; Firefox/Safari's does not.
    const text = stack && stack.startsWith(name) ? stack : [`${name}: ${message}`, stack].filter(Boolean).join('\n');

    const entry = {
      '@type': REPORTED_ERROR_EVENT,
      serviceContext: { service: WEB_SERVICE, version: report.appVersion || 'unknown' },
      context: {
        httpRequest: { url: route, userAgent: (req.get('user-agent') || '').slice(0, 200) },
        user: req.user ? req.user.uid : undefined,
      },
      source: report.source,
      sourceMapsResolved: resolution.resolved,
      minifiedTop: resolution.minifiedTop && resolution.minifiedTop.map(scrubText),
    };

    // Failed API call details (when reported by the HttpInterceptor)
    if (report.httpUrl || report.httpMethod || report.httpStatus !== undefined) {
      entry.apiRequest = {
        method: report.httpMethod,
        url: scrubText(stripUrl(report.httpUrl)),
        status: report.httpStatus,
      };
    }

    // Without a stack, give Error Reporting something to group by
    if (!stack) {
      entry.context.reportLocation = { filePath: route || 'unknown', lineNumber: 0, functionName: name };
    }

    logger.error(entry, text);
    res.status(204).end();
  }
);

module.exports = router;
