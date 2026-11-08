import { Prisma } from '../generated/prisma/index.js';
import config from '../config/index.js';
import { createLogger } from '../config/logger.js';
import {
  ApiError,
  ValidationError,
  AuthenticationError,
  ConflictError,
  NotFoundError,
  InternalError,
  ServiceUnavailableError,
  DatabaseOperationError,
} from '../utils/apiError.js';

const log = createLogger('error-handler');

const PRISMA_KNOWN_ERRORS = {
  P2002: err =>
    new ConflictError('A record with this value already exists.', formatPrismaMeta(err.meta)),
  P2003: err =>
    new ConflictError('This item is currently referenced and cannot be modified.', formatPrismaMeta(err.meta)),
  P2014: err =>
    new ConflictError('This action cannot be completed due to related records.', formatPrismaMeta(err.meta)),
  P2025: () => new NotFoundError('The requested record was not found.'),
};

const TOKEN_ERROR_NAMES = new Set(['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError']);
const DB_UNREACHABLE_CODES = new Set(['P1001', 'P1002', 'P1008', 'P1017', 'P2024', 'P2037']);

function findDatabaseFailure(err) {
  const seen = new Set();
  let current = err;

  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current);
    const code = current.errorCode ?? current.code;
    if (code === 'P1000') {
      return new ServiceUnavailableError(
        'Database authentication failed. Please check the service configuration.',
        'DATABASE_AUTHENTICATION_FAILED'
      );
    }
    if (DB_UNREACHABLE_CODES.has(code)) {
      const timedOut = ['P1002', 'P1008', 'P2024'].includes(code);
      return new ServiceUnavailableError(
        timedOut
          ? 'The database connection timed out. Please try again in a few moments.'
          : 'The database server is temporarily unavailable. Please try again in a few moments.',
        timedOut ? 'DATABASE_TIMEOUT' : 'DATABASE_UNAVAILABLE'
      );
    }

    current = current.cause;
  }

  const messages = [];
  const seenMessages = new Set();
  let currentMessage = err;
  while (currentMessage && typeof currentMessage === 'object' && !seenMessages.has(currentMessage)) {
    seenMessages.add(currentMessage);
    if (currentMessage.message) messages.push(String(currentMessage.message));
    currentMessage = currentMessage.cause;
  }
  const combinedMessage = messages.join(' ');
  if (/password authentication failed|database authentication failed|SASL.*authentication failed/i.test(combinedMessage)) {
    return new ServiceUnavailableError(
      'Database authentication failed. Please check the service configuration.',
      'DATABASE_AUTHENTICATION_FAILED'
    );
  }
  if (/received network error or non-101 status code|can't reach database server|cannot reach database server|database connection.*(?:failed|closed|refused|timed out)|websocket.*(?:failed|closed|handshake)/i.test(combinedMessage)) {
    return new ServiceUnavailableError(
      'The database server is temporarily unavailable. Please try again in a few moments.',
      'DATABASE_UNAVAILABLE'
    );
  }

  return null;
}

function formatPrismaMeta(meta) {
  const field = Array.isArray(meta?.target) ? meta.target.join(', ') : (meta?.target ?? undefined);
  if (!field) return [];
  return [{ field, message: `Conflicting value on field: ${field}` }];
}

export function toApiError(err) {
  if (err instanceof ApiError) return err;

  const databaseFailure = findDatabaseFailure(err);
  if (databaseFailure) return databaseFailure;

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const mapper = PRISMA_KNOWN_ERRORS[err.code];
    return mapper ? mapper(err) : new DatabaseOperationError();
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return new ValidationError('The information provided is not valid. Please check and try again.');
  }

  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientUnknownRequestError ||
    err instanceof Prisma.PrismaClientRustPanicError
  ) {
    return new DatabaseOperationError();
  }

  if (isBodyParserError(err)) {
    return new ValidationError('Invalid JSON in request body.', [
      { field: 'body', message: 'The request body could not be parsed as valid JSON.' },
    ]);
  }

  if (TOKEN_ERROR_NAMES.has(err?.name)) {
    return new AuthenticationError('Invalid or expired token.');
  }

  return new InternalError();
}

function isBodyParserError(err) {
  return (
    (typeof err?.type === 'string' && err.type.startsWith('entity.')) ||
    (err instanceof SyntaxError &&
      Number.isInteger(err.status) &&
      err.status >= 400 &&
      err.status < 500)
  );
}

function logError(apiError, err, req) {
  if (apiError instanceof InternalError || apiError.statusCode >= 500) {
    log.error(
      {
        err,
        requestId: req.id,
        method: req.method,
        url: req.originalUrl,
        statusCode: apiError.statusCode,
        code: apiError.code,
      },
      'Request failed with an unexpected error'
    );
    return;
  }

  if (config.isDevelopment || config.nodeEnv === 'test') {
    log.warn(
      {
        requestId: req.id,
        method: req.method,
        url: req.originalUrl,
        statusCode: apiError.statusCode,
        code: apiError.code,
      },
      `Request failed: ${apiError.message}`
    );
  }
}

function buildErrorBody(apiError, requestId) {
  const body = {
    success: false,
    error: {
      code: apiError.code,
      message: apiError.message,
      details: apiError.details ?? [],
      requestId,
    },
  };

  if (!config.isProduction) {
    body.error.stack = apiError.stack;
  }

  return body;
}

export function notFound(req, res, next) {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, req, res, next) {
  if (!err) {
    next();
    return;
  }

  if (res.headersSent) {
    next(err);
    return;
  }

  const apiError = toApiError(err);

  logError(apiError, err, req);
  res.status(apiError.statusCode).json(buildErrorBody(apiError, req.id));
}

export default errorHandler;
