const { OAuth2Client } = require('google-auth-library');
const logger = require('./logger');

const client = new OAuth2Client();

/** Accepts only OIDC tokens from Cloud Scheduler's service account. */
const authenticateSchedulerJob = async (req, res, next) => {
  const audience = process.env.JOB_AUDIENCE;
  const allowedEmail = process.env.JOB_INVOKER_SA;
  if (!audience || !allowedEmail) {
    logger.error({ event: 'JOB_AUTH_MISCONFIGURED' }, 'JOB_AUDIENCE / JOB_INVOKER_SA not set');
    return res.status(503).json({ code: 'JOB_AUTH_MISCONFIGURED' });
  }

  const match = /^Bearer (.+)$/.exec(req.header('Authorization') || '');
  if (!match) return res.status(401).json({ code: 'UNAUTHENTICATED' });

  try {
    const ticket = await client.verifyIdToken({ idToken: match[1], audience });
    const payload = ticket.getPayload();
    if (payload?.email !== allowedEmail || payload.email_verified !== true) {
      logger.warn({ event: 'JOB_AUTH_FORBIDDEN', email: payload?.email }, 'Job call from unexpected identity');
      return res.status(403).json({ code: 'FORBIDDEN' });
    }
    return next();
  } catch (error) {
    logger.warn({ event: 'JOB_AUTH_INVALID_TOKEN', reason: error.message }, 'Invalid job token');
    return res.status(401).json({ code: 'UNAUTHENTICATED' });
  }
};

module.exports = authenticateSchedulerJob;