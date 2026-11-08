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
  DATABASE_UNAVAILABLE: 'The system is temporarily unable to reach the database. Please try again in a few moments.',
  DATABASE_AUTHENTICATION_FAILED: 'The service is temporarily unavailable due to a configuration issue. Please contact support.',
  DATABASE_TIMEOUT: 'The operation timed out while communicating with the database. Please try again.',
  DATABASE_ERROR: 'A temporary service problem occurred. Please try again shortly.',
  INTERNAL_ERROR: 'A temporary service problem occurred. Please try again shortly.',
  SERVICE_UNAVAILABLE: 'The service is temporarily unavailable. Please try again in a few moments.',
  RATE_LIMIT_EXCEEDED: 'Too many requests. Please wait a moment and try again.',
  NETWORK_CONNECTION_ERROR: 'Unable to reach the server. Please check your network connection and try again.',
  NETWORK_TIMEOUT: 'The connection timed out. Please try again.',
  NETWORK_DNS_ERROR: 'Unable to resolve the server address. Please check your network connection.',
  AUTHENTICATION_ERROR: 'Your session has expired. Please sign in again.',
  SESSION_EXPIRED: 'Your session has expired. Please sign in again.',
  INVALID_SESSION: 'Your session is invalid. Please sign in again.',
  AUTHORIZATION_ERROR: 'You do not have permission to perform this action.',
};

const STATUS_FRIENDLY_MESSAGES = {
  401: 'Your session has expired. Please sign in again.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource was not found.',
  429: 'Too many requests. Please wait a moment and try again.',
  500: 'A temporary service problem occurred. Please try again shortly.',
  502: 'The server is temporarily unavailable. Please try again shortly.',
  503: 'The service is temporarily unavailable. Please try again in a few moments.',
  504: 'The request took longer than expected. Please try again.',
};

export function isTechnicalMessage(text) {
  if (typeof text !== 'string') return false;
  return TECHNICAL_PATTERNS.some(pattern => pattern.test(text));
}

export function formatErrorMessage(error, fallback = 'An unexpected error occurred. Please try again.') {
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
        return 'The service is temporarily unavailable. Please try again in a few moments.';
      }
      if (/network|fetch|connection|offline|econnrefused|enotfound/i.test(rawMessage)) {
        return 'Unable to reach the server. Please check your network connection and try again.';
      }
      if (/timeout|etimedout/i.test(rawMessage)) {
        return 'The request took longer than expected. Please try again.';
      }
      return 'A temporary service problem occurred. Please try again shortly.';
    }
    return rawMessage;
  }

  return fallback;
}

export default formatErrorMessage;
