import { AuthenticationError, AuthorizationError } from '../utils/apiError.js';

export function authorize(...allowedRoles) {
  if (allowedRoles.length === 0) {
    throw new TypeError('authorize() requires at least one allowed role');
  }

  return (req, res, next) => {
    const staff = req.staff;
    if (!staff || !Array.isArray(staff.roles) || staff.roles.length === 0) {
      next(new AuthenticationError('Authentication required'));
      return;
    }

    const hasRole = staff.roles.some(role => allowedRoles.includes(role));
    if (!hasRole) {
      next(new AuthorizationError('You do not have permission to perform this action'));
      return;
    }

    next();
  };
}

export default authorize;
