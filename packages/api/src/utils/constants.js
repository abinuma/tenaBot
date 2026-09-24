export const CONTENT_STATUSES = Object.freeze([
  'DRAFT',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'PUBLISHED',
  'UNPUBLISHED',
  'ARCHIVED',
]);

export const TRANSLATION_STATUSES = Object.freeze([
  'DRAFT',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'PUBLISHED',
]);

export const QUESTION_STATUSES = Object.freeze(['PENDING', 'ANSWERED', 'ESCALATED']);

export const ROLES = Object.freeze([
  'CONTENT_MANAGER',
  'SUPER_ADMIN',
  'SUPPORT_AGENT',
  'HEALTH_REVIEWER',
  'TRANSLATOR',
  'ANALYST',
]);

export const ISO_639_1_CODES = Object.freeze(['en', 'am', 'om', 'ti']);
export const ISO_639_3_CODES = Object.freeze(['sid', 'ktb', 'wal']);
export const ACTIVE_LANGUAGE_CODES = Object.freeze([...ISO_639_1_CODES, ...ISO_639_3_CODES]);
export const DEPRECATED_LANGUAGE_CODES = Object.freeze(['kam', 'wol']);

export const CONTENT_STATUS_SET = new Set(CONTENT_STATUSES);
export const QUESTION_STATUS_SET = new Set(QUESTION_STATUSES);
export const ROLE_SET = new Set(ROLES);
export const ACTIVE_LANGUAGE_CODE_SET = new Set(ACTIVE_LANGUAGE_CODES);