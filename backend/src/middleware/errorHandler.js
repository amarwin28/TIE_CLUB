class AppError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // PostgreSQL unique constraint violation
  if (err && err.code === '23505') {
    return res.status(409).json({
      success: false,
      message: 'A record with these unique details already exists.',
    });
  }

  // PostgreSQL foreign key violation
  if (err && err.code === '23503') {
    return res.status(400).json({
      success: false,
      message: 'Referenced record does not exist or cannot be removed.',
    });
  }

  // Multer file upload error
  if (err && err.name === 'MulterError') {
    return res.status(400).json({
      success: false,
      message: `File upload error: ${err.message}`,
    });
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({
    success: false,
    message: 'Internal server error',
  });
}

module.exports = { AppError, notFoundHandler, errorHandler };
