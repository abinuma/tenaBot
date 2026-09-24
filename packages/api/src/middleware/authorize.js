import { AuthenticationError, AuthorizationError } from '../utils/apiError.js';
import { ROLE_SET } from '../utils/constants.js';

export function authorize(...allowedRoles) {
  if (allowedRoles.length === 0) {
    throw new TypeError('authorize() requires at least one allowed role');
  }

  const unknownRoles = [...new Set(allowedRoles.filter(role => !ROLE_SET.has(role)))];
  if (unknownRoles.length > 0) {
    throw new TypeError(`authorize() received unknown role(s): ${unknownRoles.join(', ')}`);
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
