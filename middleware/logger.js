const pino = require('pino');
const { getRequestContext } = require('./requestContext');

const isProduction = process.env.NODE_ENV === 'production';
const SERVICE_NAME = 'memorise-api';
// GIT_SHA is set in the deploy workflow; K_REVISION is set automatically by Cloud Run.
const VERSION = process.env.GIT_SHA || process.env.K_REVISION || 'dev';
const PROJECT_ID = process.env.GCP_PROJECT_ID;

const DEFAULT_SERVICE_CONTEXT = { service: SERVICE_NAME, version: VERSION };

const SEVERITY = {
  trace: 'DEBUG',
  debug: 'DEBUG',
  info: 'INFO',
  warn: 'WARNING',
  error: 'ERROR',
  fatal: 'CRITICAL',
};

const common = {
  level: process.env.LOG_LEVEL || (isProduction ? 'info' : 'debug'),

  // Safety net only. The real rule: never pass bodies, headers or tokens to the logger.
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'headers.authorization',
      'authorization',
      'password',
      '*.password',
      '*.token',
      '*.idToken',
      'err.sql', // mysql2 attaches the full SQL text to errors
    ],
  },

  // Adds requestId / userId / trace to every log line written during a request.
  mixin() {
    const ctx = getRequestContext();
    if (!ctx) return {};
    const fields = { requestId: ctx.requestId };
    if (ctx.userId) fields.userId = ctx.userId;
    if (ctx.traceId && PROJECT_ID) {
      fields['logging.googleapis.com/trace'] = `projects/${PROJECT_ID}/traces/${ctx.traceId}`;
    }
    return fields;
  },
};

const options = isProduction
  ? {
      ...common,
      // Cloud Logging field names
      messageKey: 'message',
      timestamp: pino.stdTimeFunctions.isoTime,
      base: null, // drop pid/hostname; serviceContext is added per entry below
      formatters: {
        level: (label) => ({ severity: SEVERITY[label] || 'DEFAULT' }),
        log: (obj) => {
          // A log call may pass its own serviceContext (e.g. the client-error endpoint
          // reports as `memorise-web`); otherwise the entry belongs to this API.
          const out = { serviceContext: DEFAULT_SERVICE_CONTEXT, ...obj };
          // Error Reporting looks for `stack_trace` (or a stack in `message`)
          if (obj.err && obj.err.stack) out.stack_trace = obj.err.stack;
          return out;
        },
      },
    }
  : {
      ...common,
      transport: {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: true, ignore: 'pid,hostname' },
      },
    };

module.exports = pino(options);