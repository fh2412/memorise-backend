const { getFirebaseAuth } = require('../config/firebaseAdmin');
const { setRequestUser } = require('./requestContext');

const unauthorized = (message, code, cause) => {
  const error = new Error(message);
  error.status = 401;
  error.code = code; // stable identifier for the frontend and for log-based metrics
  error.unauthorized = true;
  if (cause) error.cause = cause; // the central errorHandler logs cause.code, never the token
  return error;
};

/**
 * Middleware to authenticate Firebase token
 * @description Verifies the token and adds user data to the request object.
 * Logging of failures happens once, centrally, in errorHandler (WARNING).
 */
const authenticateFirebaseToken = async (req, res, next) => {
  if (req.user) return next(); // verified by the global optionalAuthenticate (per-user rate limiting)

  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(unauthorized('Unauthorized: No token provided', 'AUTH_NO_TOKEN'));
  }

  const token = authHeader.split(' ')[1];

  try {
    const decodedToken = await getFirebaseAuth().verifyIdToken(token);
    req.user = decodedToken;
    setRequestUser(decodedToken.uid);
    next();
  } catch (error) {
    next(unauthorized('Unauthorized: Invalid token', 'AUTH_INVALID_TOKEN', error));
  }
};

module.exports = authenticateFirebaseToken;