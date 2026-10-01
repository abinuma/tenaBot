export const NAVIGATION = Object.freeze([
  { label: 'Overview', to: '/', icon: '◫', roles: [] },
  {
    label: 'Content',
    to: '/content',
    icon: '▤',
    roles: ['CONTENT_MANAGER', 'HEALTH_REVIEWER', 'TRANSLATOR', 'SUPER_ADMIN'],
  },
  { label: 'Questions', to: '/questions', icon: '/question.svg', roles: ['SUPPORT_AGENT', 'SUPER_ADMIN'] },
  { label: 'Categories', to: '/categories', icon: '/layer.svg', roles: ['CONTENT_MANAGER', 'TRANSLATOR', 'SUPER_ADMIN'] },
  { label: 'Staff', to: '/staff', icon: '♙', roles: ['SUPER_ADMIN'] },
  {
    label: 'Languages',
    to: '/languages',
    icon: '/language.svg',
    roles: ['SUPER_ADMIN', 'CONTENT_MANAGER', 'TRANSLATOR', 'HEALTH_REVIEWER', 'ANALYST'],
  },
  { label: 'Profile options', to: '/profile-options', icon: '☷', roles: ['SUPER_ADMIN', 'CONTENT_MANAGER'] },
  { label: 'Audit logs', to: '/audit-logs', icon: '◷', roles: ['SUPER_ADMIN', 'ANALYST'] },
]);
