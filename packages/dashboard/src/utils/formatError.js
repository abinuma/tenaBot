/**
 * User-friendly error message formatter for the dashboard.
 * Inspects error objects, HTTP status codes, and error messages to ensure that
 * technical jargon, database details, or raw stack/connection terms are never
 * displayed to administrative users.
 */

const TECHNICAL_PATTERNS = [
  /DATABASE_URL/i,
  /prisma/i,
  /\bpostgres(?:ql)?\b/i,
  /\bneon\b/i,
  /\bmysql\b/i,
  /\bmongodb\b/i,
  /\bsqlite\b/i,
  /database.*(?:unreachable|availability|connection|credential|failed|refused|closed)/i,
  /cannot reach database/i,
  /can't reach database/i,
  /received network error or non-101/i,
  /websocket/i,
  /\bECONNREFUSED\b/i,
  /\bETIMEDOUT\b/i,
  /\bENOTFOUND\b/i,
  /socket hang up/i,
  /foreign key constraint/i,
  /unique constraint/i,
  /syntaxerror/i,
  /typeerror/i,
  /referenceerror/i,
  /unexpected token/i,
  /cannot read propert/i,
  /failed to fetch/i,
  /load failed/i,
  /networkerror/i,
  /request failed \(\d+\)/i,
];

const CODE_FRIENDLY_MESSAGES = {
  DATABASE_UNAVAILABLE: 'Service temporarily unavailable. Please try again shortly.',
  DATABASE_AUTHENTICATION_FAILED: 'Service temporarily unavailable. Please try again shortly.',
  DATABASE_TIMEOUT: 'Request timed out. Please try again.',
  DATABASE_ERROR: 'Service temporarily unavailable. Please try again.',
  INTERNAL_ERROR: 'A temporary problem occurred. Please try again.',
  SERVICE_UNAVAILABLE: 'Service temporarily unavailable. Please try again.',
  RATE_LIMIT_EXCEEDED: 'Too many requests. Please wait a moment.',
  NETWORK_CONNECTION_ERROR: 'Connection failed. Please check your network.',
  NETWORK_TIMEOUT: 'Connection timed out. Please try again.',
  NETWORK_DNS_ERROR: 'Connection failed. Please check your network.',
  AUTHENTICATION_ERROR: 'Session expired. Please sign in again.',
  SESSION_EXPIRED: 'Session expired. Please sign in again.',
  INVALID_SESSION: 'Invalid session. Please sign in again.',
  AUTHORIZATION_ERROR: 'You do not have permission for this action.',
};

const STATUS_FRIENDLY_MESSAGES = {
  401: 'Session expired. Please sign in again.',
  403: 'You do not have permission for this action.',
  404: 'Requested item not found.',
  429: 'Too many requests. Please wait a moment.',
  500: 'A temporary problem occurred. Please try again.',
  502: 'Service temporarily unavailable. Please try again.',
  503: 'Service temporarily unavailable. Please try again.',
  504: 'Request timed out. Please try again.',
};

export function isTechnicalMessage(text) {
  if (typeof text !== 'string') return false;
  return TECHNICAL_PATTERNS.some(pattern => pattern.test(text));
}

export function formatErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return '';

  const rawMessage = typeof error === 'string'
    ? error
    : error?.message || error?.error?.message || '';

  const code = error?.code || error?.error?.code || '';
  const status = error?.status || error?.statusCode || error?.error?.status || 0;

  // 1. Match specific known error codes
  if (code && CODE_FRIENDLY_MESSAGES[code]) {
    return CODE_FRIENDLY_MESSAGES[code];
  }

  // 2. Match server status codes
  if (status && STATUS_FRIENDLY_MESSAGES[status]) {
    // Preserve friendly business/validation messages for 400 and 404
    if ((status === 400 || status === 404) && rawMessage && !isTechnicalMessage(rawMessage)) {
      return rawMessage;
    }
    if (status >= 500) {
      return STATUS_FRIENDLY_MESSAGES[status];
    }
  }

  // 3. Inspect message for technical jargon
  if (rawMessage) {
    if (isTechnicalMessage(rawMessage)) {
      if (/database|DATABASE_URL|prisma|postgres|mysql|mongodb|neon/i.test(rawMessage)) {
        return 'Service temporarily unavailable. Please try again.';
      }
      if (/network|fetch|connection|offline|econnrefused|enotfound/i.test(rawMessage)) {
        return 'Connection failed. Please check your network.';
      }
      if (/timeout|etimedout/i.test(rawMessage)) {
        return 'Request timed out. Please try again.';
      }
      return 'A temporary problem occurred. Please try again.';
    }
    return rawMessage;
  }

  return fallback;
}

export default formatErrorMessage;
