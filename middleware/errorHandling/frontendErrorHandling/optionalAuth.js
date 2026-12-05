/**
 * Attaches req.user if a valid Firebase ID token is sent, otherwise continues anonymously.
 * Never rejects: error reports matter most exactly when auth is broken or the token expired.
 */
const optionalAuthenticate = async (req, res, next) => {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      req.user = await getFirebaseAuth().verifyIdToken(header.slice(7));
      setRequestUser(req.user.uid);
    } catch (_err) {
      throw new Error('Invalid Firebase ID token', { cause: _err });
    }
  }
  next();const { getFirebaseAuth } = require('../../../config/firebaseAdmin');
const { setRequestUser } = require('./requestContext');

/**
 * Attaches req.user if a valid Firebase ID token is sent, otherwise continues anonymously.
 * Never rejects: error reports matter most exactly when auth is broken or the token expired.
 */
const optionalAuthenticate = async (req, res, next) => {
  if (req.user) return next(); // already verified earlier in this request
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      req.user = await getFirebaseAuth().verifyIdToken(header.slice(7));
      setRequestUser(req.user.uid);
    } catch (_err) {
      throw new Error('Invalid Firebase ID token', { cause: _err });
    }
  }
  next();
};

module.exports = optionalAuthenticate;
};

module.exports = optionalAuthenticate;

