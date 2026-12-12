export const NAVIGATION = Object.freeze([
  {
    label: 'Overview',
    to: '/',
    icon: '/overview.svg',
    roles: ['SUPER_ADMIN', 'CONTENT_MANAGER', 'HEALTH_REVIEWER', 'SUPPORT_AGENT', 'ANALYST'],
  },
  {
    label: 'Content',
    to: '/content',
    icon: '/content.svg',
    roles: ['CONTENT_MANAGER', 'HEALTH_REVIEWER', 'SUPER_ADMIN'],
  },
  { label: 'Questions', to: '/questions', icon: '/question.svg', roles: ['SUPPORT_AGENT', 'SUPER_ADMIN'] },
  { label: 'Categories', to: '/categories', icon: '/layer.svg', roles: ['CONTENT_MANAGER', 'TRANSLATOR', 'SUPER_ADMIN'] },
  { label: 'Staff', to: '/staff', icon: '/staff.svg', roles: ['SUPER_ADMIN'] },
  {
    label: 'Languages',
    to: '/languages',
    icon: '/language.svg',
    roles: ['SUPER_ADMIN', 'CONTENT_MANAGER', 'HEALTH_REVIEWER', 'ANALYST'],
  },
  {
    label: 'Bot texts',
    to: '/system-texts',
    icon: '/language.svg',
    roles: ['SUPER_ADMIN', 'CONTENT_MANAGER', 'TRANSLATOR'],
  },
  { label: 'Profile options', to: '/profile-options', icon: '☷', roles: ['SUPER_ADMIN', 'CONTENT_MANAGER'] },
  { label: 'Audit logs', to: '/audit-logs', icon: '/audit.svg', roles: ['SUPER_ADMIN', 'ANALYST'] },
]);
