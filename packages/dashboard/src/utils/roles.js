export const ROLE_LABELS = Object.freeze({
  SUPER_ADMIN: 'Super Admin',
  CONTENT_MANAGER: 'Content Manager',
  SUPPORT_AGENT: 'Support Agent',
  TRANSLATOR: 'Translator',
  HEALTH_REVIEWER: 'Health Reviewer',
  ANALYST: 'Analyst',
});

export function hasAnyRole(userRoles = [], allowedRoles = []) {
  if (allowedRoles.length === 0) return true;
  return allowedRoles.some(role => userRoles.includes(role));
}
