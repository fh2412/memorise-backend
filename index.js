const express = require('express');
require('express-async-errors');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 3000; // Define the port for the server
const { apiLimiter, userLimiter, feedbackLimiter } = require('./middleware/rateLimiter');
const optionalAuthenticate = require('./middleware/errorHandling/frontendErrorHandling/optionalAuth');
const helmetConfig = require('./middleware/helmetConfig');
const logger = require('./middleware/logger');
const { requestContext } = require('./middleware/requestContext');
const errorHandler = require('./middleware/errorHandling/errorHandler');
const notFoundHandler = require('./middleware/errorHandling/notFoundHandler');
const { initializeFirebaseAdmin } = require('./config/firebaseAdmin');
const db = require('./config/db'); // adjust to wherever db.js lives (needed for shutdown)
const verifyAppCheck = require('./middleware/appCheckMiddleware');
const { AsyncResource } = require('node:async_hooks');

const allowedOrigins = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
const bindNext = (mw) => (req, res, next) => mw(req, res, AsyncResource.bind(next));

// Define components (separate files for better organization)
const usersRoutes = require('./components/users/usersController');
const planRoutes = require('./components/plan-overview/planOverviewController');
const memoryCreateRoutes = require('./components/memory-create/memoryCreateController');
const memoryEditRoutes = require('./components/memory-edit/memoryEditController');
const memoryUploadRoutes = require('./components/memory-uploads/memoryUploadsController');
const memoryMapsRoutes = require('./components/memory-map/memoryMapController');
const memoryDownloadRoutes = require('./components/memory-download/memoryDownloadController');
const memoriesRoutes = require('./components/memories/memoriesController');
const memoryPlanRoutes = require('./components/plan-items/planItemsController');
const linkPreviewRoutes = require('./components/link-preview/linkPreviewController');
const planBookingsRoutes = require('./components/plan-bookings/planBookingsController');
const planProgressRoutes = require('./components/plan-progress/planProgressController')
const planCommentsRoutes = require('./components/plan-comments/planCommentsController')
const planDestinationRoutes = require('./components/plan-destination/planDestinationController');
const memoryPlanAvailabilityRoutes = require('./components/plan-availability/planAvailabilityController');
const memoryPlanPollsRoutes = require('./components/plan-polls/planPollsController');
const friendsRoutes = require('./components/friends/friendsController');
const memoryStatsRoutes = require('./components/memorystats/memoryStatsController');
const locationRoutes = require('./components/locations/locationsController');
const pinnedMemoriesRoutes = require('./components/pinned-memories/pinnedMemoriesController');
const activityRoutes = require('./components/activities/activitiesController');
const bookmarkingRoutes = require('./components/activity_bookmarking/bookmarkingController');
const feedbackRoutes = require('./components/feedback');
const inviteRoutes = require('./components/invitations/invitationsController');
const ogPreviewRouter = require('./components/og-preview-route');
const liveRoutes = require('./components/live-memories/liveMemoriesController');
const planExpensesRoutes = require('./components/plan-expenses/planExpensesController');
const clientErrorsRoutes = require('./middleware/errorHandling/frontendErrorHandling/clientErrorsController');
const jobRoutes = require('./components/jobsRoutes')


// Middleware setup
app.set('trust proxy', 1);
app.use(cors({ origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)) }));
app.use(requestContext);                                  // now FIRST
app.use('/api/client-errors', bindNext(express.json({ limit: '16kb' })));
app.use(bindNext(express.json({ limit: '100kb' })));
app.use(helmetConfig);

app.use('/api/', apiLimiter);
app.use('/api/', (req, res, next) => req.path.startsWith('/jobs') ? next() : optionalAuthenticate(req, res, next), userLimiter);
app.use('/api/', (req, res, next) => {
  if (req.path.startsWith('/jobs')|| req.path.startsWith('/client-errors')) return next();
  return verifyAppCheck(req, res, next);
});


app.use('/api/users', usersRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/memories', memoryCreateRoutes);
app.use('/api/memories', memoryEditRoutes);
app.use('/api/memories', memoryUploadRoutes);
app.use('/api/memories', memoryDownloadRoutes);
app.use('/api/memories', memoryMapsRoutes);
app.use('/api/memories', memoriesRoutes);
app.use('/api/memories/:memoryId/plan', memoryPlanRoutes);
app.use('/api/memories/:memoryId/plan', linkPreviewRoutes);
app.use('/api/memories/:memoryId/plan/bookings', planBookingsRoutes);
app.use('/api/memories/:memoryId/plan', planProgressRoutes);
app.use('/api/memories/:memoryId/plan/availability', memoryPlanAvailabilityRoutes);
app.use('/api/memories/:memoryId/plan/polls', memoryPlanPollsRoutes);
app.use('/api/memories/:memoryId/plan/items/:itemId', planCommentsRoutes);
app.use('/api/memories/:memoryId/plan/destination', planDestinationRoutes);
app.use('/api/memories/:memoryId/plan/expenses', planExpensesRoutes);
app.use('/api/friends', friendsRoutes);
app.use('/api/memorystats', memoryStatsRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/pinned', pinnedMemoriesRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/bookmarking', bookmarkingRoutes);
app.use('/api/feedback', feedbackLimiter, feedbackRoutes);
app.use('/api/invite', inviteRoutes);
app.use('/api/live', liveRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/client-errors', clientErrorsRoutes);
app.use('/og', ogPreviewRouter);

// Liveness: is the process up? (use this for Cloud Run probes)
app.get('/health', (req, res) => res.status(200).send('OK'));

// Readiness: can we reach the database? (use this for monitoring/uptime checks, NOT for probes,
// otherwise a database hiccup would block deployments)
let readyCache = { at: 0, ok: false };
app.get('/health/ready', apiLimiter, async (req, res) => {
  if (Date.now() - readyCache.at > 5000) { // cached 5s so it can't be used to hammer the DB
    let timer;
    try {
      await Promise.race([
        db.query('SELECT 1'),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('DB check timed out')), 3000); }),
      ]);
      readyCache = { at: Date.now(), ok: true };
    } catch (err) {
      logger.error({ err }, 'Readiness check failed');
      readyCache = { at: Date.now(), ok: false };
    } finally {
      clearTimeout(timer);
    }
  }
  res.status(readyCache.ok ? 200 : 503).send(readyCache.ok ? 'OK' : 'DB unavailable');
});


// Test-only route: registered ONLY when DEBUG_ROUTES_TOKEN is set
/*
if (process.env.DEBUG_ROUTES_TOKEN) {
  const crypto = require('node:crypto');
  const debugAuth = (req, res, next) => {
    const sent = Buffer.from(req.get('x-debug-token') || '');
    const expected = Buffer.from(process.env.DEBUG_ROUTES_TOKEN);
    if (sent.length !== expected.length || !crypto.timingSafeEqual(sent, expected)) return res.status(404).end();
    next();
  };
  app.get('/_debug/error', debugAuth, async (req, res) => {
    logger.info('Debug route called'); // used for the trace-correlation check
    await Promise.resolve();
    throw new Error('Test error from /_debug/error'); // async throw -> also tests express-async-errors
  });
  app.get('/_debug/crash', debugAuth, (req, res) => {
    res.status(202).send('crashing');
    setTimeout(() => Promise.reject(new Error('Test unhandled rejection')), 100);
  });
}
*/
// Unknown routes -> JSON 404, then the central error handler (both after all routes)
app.use(notFoundHandler);
app.use(errorHandler);

let server;

// ---- Graceful shutdown -------------------------------------------------
// Cloud Run sends SIGTERM and kills the instance ~10s later.
let shuttingDown = false;
const shutdown = async (signal, exitCode = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutting down gracefully');

  // Hard stop slightly before Cloud Run's 10s deadline
  setTimeout(() => {
    logger.error('Forced shutdown due to timeout');
    process.exit(1);
  }, 8000).unref();

  try {
    if (server) await new Promise((resolve) => server.close(resolve)); // stop accepting, finish in-flight
    await db.end(); // close the MySQL pool
  } catch (err) {
    logger.error({ err }, 'Error during shutdown');
    exitCode = exitCode || 1;
  }
  process.exit(exitCode);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Process state is undefined after these: log (CRITICAL -> Error Reporting), drain, exit NON-zero
// so Cloud Run counts it as a crash. pino writes to stdout synchronously in production, so the
// log line is not lost on exit.
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception');
  shutdown('uncaughtException', 1);
});

process.on('unhandledRejection', (reason) => {
  const err = reason instanceof Error ? reason : new Error(`Unhandled rejection: ${String(reason)}`);
  logger.fatal({ err }, 'Unhandled rejection');
  shutdown('unhandledRejection', 1);
});

// ---- Startup -----------------------------------------------------------
// Fail fast: without Firebase Admin no request can be authenticated, so don't serve traffic.
// Cloud Run then reports a failed revision instead of a "healthy" but broken one.
const start = async () => {
  try {
    await initializeFirebaseAdmin();
  } catch (err) {
    logger.fatal({ err }, 'Firebase Admin initialization failed');
    process.exit(1);
  }
  server = app.listen(PORT, () => {
    logger.info(`Server is running on port ${PORT}`);
  });
};

start();