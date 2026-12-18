const { getFirebaseAuth } = require('../../../config/firebaseAdmin');
const { setRequestUser } = require('../../../middleware/requestContext');

/**
 * Attaches req.user if a valid Firebase ID token is sent, otherwise continues anonymously.
 * Never rejects: error reports matter most exactly when auth is broken or the token expired.
 */
const optionalAuthenticate = async (req, res, next) => {
  if (req.user || req.authError) return next(); // already ran (global + client-errors router)
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      req.user = await getFirebaseAuth().verifyIdToken(header.slice(7));
      setRequestUser(req.user.uid);
    } catch (err) {
      // Never reject here. Routes that REQUIRE auth turn this into a 401.
      req.authError = err.code || 'auth/invalid-token';
    }
  }
  next();
};

module.exports = optionalAuthenticate;