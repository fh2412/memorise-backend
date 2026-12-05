// middleware/rateLimiter.js
const rateLimit = require('express-rate-limit');

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const FIFTEEN_MINUTES = 15 * MINUTE;

// Same response shape as before so the frontend keeps working
const tooMany = (req, res) => {
  res.status(429).json({
    error: 'Too many requests',
    message: 'Please try again later.',
  });
};

// NOTE: all limiters use the in-memory store, so limits apply per Cloud Run instance.
// That is fine for launch; revisit (shared store) only if you see abuse across instances.

// Layer 1: per IP, BEFORE authentication. A generous backstop against abusive clients.
// Kept high on purpose: many real users can share one IP (offices, universities, mobile carriers).
// (Previously this keyed on req.user?.uid, which is never set at this point, so it was per IP anyway.)
const apiLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 3000,
  standardHeaders: true,
  legacyHeaders: false,
  handler: tooMany,
});

// Layer 2: per authenticated user. This is the fairness control.
// Runs after optionalAuthenticate; requests without a valid token are skipped
// (they are already covered by layer 1).
const userLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 1500,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => !req.user,
  keyGenerator: (req) => req.user.uid,
  handler: tooMany,
});

// Layer 3: strict limiters for expensive or abusable routes, per user (falls back to IP).
const createStrictLimiter = ({ windowMs, limit }) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => (req.user ? `user:${req.user.uid}` : `ip:${req.ip}`),
    handler: tooMany,
  });

// Starting points: tune them with real traffic (429s show up in Cloud Run request logs).
const feedbackLimiter = createStrictLimiter({ windowMs: HOUR, limit: 5 });          // creates GitHub issues
const downloadLimiter = createStrictLimiter({ windowMs: FIFTEEN_MINUTES, limit: 5 });  // ZIP: CPU + egress
const uploadLimiter = createStrictLimiter({ windowMs: FIFTEEN_MINUTES, limit: 600 });  // many files per session

const authLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 30,                // 30 requests per IP per window
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later.' },
});

module.exports = {
  apiLimiter,
  userLimiter,
  authLimiter,
  feedbackLimiter,
  downloadLimiter,
  uploadLimiter,
};