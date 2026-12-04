const { AsyncLocalStorage } = require('node:async_hooks');
const crypto = require('node:crypto');

const storage = new AsyncLocalStorage();

// X-Cloud-Trace-Context: TRACE_ID/SPAN_ID;o=TRACE_TRUE
const parseTraceId = (header) => {
  const match = /^([0-9a-f]{32})/i.exec(header || '');
  return match ? match[1] : undefined;
};

/**
 * Opens a per-request context so EVERY logger call (even in services/repositories
 * that never see `req`) automatically carries requestId, userId and the Cloud Trace ID.
 * Mount it AFTER express.json(): body parsing runs on stream callbacks that can drop
 * AsyncLocalStorage context.
 */
const requestContext = (req, res, next) => {
  const requestId = crypto.randomUUID();
  res.setHeader('X-Request-Id', requestId); // lets users/support quote an ID that maps to logs
  storage.run(
    { requestId, traceId: parseTraceId(req.get('x-cloud-trace-context')), userId: undefined },
    next
  );
};

const getRequestContext = () => storage.getStore();

const setRequestUser = (uid) => {
  const ctx = storage.getStore();
  if (ctx) ctx.userId = uid;
};

module.exports = { requestContext, getRequestContext, setRequestUser };