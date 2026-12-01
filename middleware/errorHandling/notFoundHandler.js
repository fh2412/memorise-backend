// Mount after all routes, before errorHandler, so unknown routes get the JSON error format.
const notFoundHandler = (req, res, next) => {
  const error = new Error('Not found');
  error.status = 404;
  error.code = 'NOT_FOUND';
  next(error);
};

module.exports = notFoundHandler;