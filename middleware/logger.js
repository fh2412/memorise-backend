const pino = require('pino');
const { getRequestContext } = require('./requestContext');

const isProduction = process.env.NODE_ENV === 'production';
const SERVICE_NAME = 'memorise-api';
const VERSION = process.env.GIT_SHA || process.env.K_REVISION || 'dev';
const PROJECT_ID = process.env.GCP_PROJECT_ID;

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
      base: { serviceContext: { service: SERVICE_NAME, version: VERSION } },
      formatters: {
        level: (label) => ({ severity: SEVERITY[label] || 'DEFAULT' }),
        // Error Reporting looks for `stack_trace` (or a stack in `message`)
        log: (obj) => (obj.err && obj.err.stack ? { ...obj, stack_trace: obj.err.stack } : obj),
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