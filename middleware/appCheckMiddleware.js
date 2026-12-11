const { getAppCheck } = require('firebase-admin/app-check');
const logger = require('./logger');

const MODE = process.env.APP_CHECK_MODE || 'monitor'; // 'off' | 'monitor' | 'enforce'

const verifyAppCheck = async (req, res, next) => {
  if (MODE === 'off') return next();

  const token = req.header('X-Firebase-AppCheck');
  let valid = false;
  if (token) {
    try {
      await getAppCheck().verifyToken(token);
      valid = true;
    } catch (err) {
      logger.warn({ reason: err.message, path: req.path }, 'Invalid App Check token');
    }
  }

  if (valid) return next();
  if (MODE === 'monitor') {
    logger.info({ path: req.path, hasToken: Boolean(token) }, 'App Check: unverified request (monitor)');
    return next();
  }
  return res.status(401).json({ code: 'APP_CHECK_FAILED', message: 'Unauthorized client' });
};

module.exports = verifyAppCheck;