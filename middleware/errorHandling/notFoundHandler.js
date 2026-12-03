const { NotFoundError } = require('./customErrors');

const notFoundHandler = (req, res, next) => next(new NotFoundError());

module.exports = notFoundHandler;