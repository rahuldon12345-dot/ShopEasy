// Shared error type + Express helpers so every endpoint returns the same error shape:
// { "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [...] } }

class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const badRequest = (message, details) => new AppError(400, 'VALIDATION_ERROR', message, details);
const notFound = (message) => new AppError(404, 'NOT_FOUND', message);
const conflict = (message, details) => new AppError(409, 'CONFLICT', message, details);

// Lets controllers be async without try/catch in each one
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const notFoundHandler = (req, res, next) => next(notFound(`Route ${req.method} ${req.originalUrl} not found`));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    err = badRequest('Request body is not valid JSON');
  }
  if (!(err instanceof AppError)) {
    if (process.env.NODE_ENV !== 'test') console.error('Unhandled error:', err);
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
  }
  const body = { code: err.code, message: err.message };
  if (err.details) body.details = err.details;
  res.status(err.status).json({ error: body });
};

module.exports = { AppError, badRequest, notFound, conflict, asyncHandler, notFoundHandler, errorHandler };
