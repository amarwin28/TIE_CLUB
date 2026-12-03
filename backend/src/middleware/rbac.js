const { AppError } = require('./errorHandler');

/**
 * Role-Based Access Control middleware.
 * Every private API independently validates the user's role.
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Forbidden: ${req.user.role} role does not have permission for this resource.`,
          403
        )
      );
    }
    return next();
  };
}

module.exports = { requireRole };
