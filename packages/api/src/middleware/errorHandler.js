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
} from '../utils/apiError.js';

const log = createLogger('error-handler');

const PRISMA_KNOWN_ERRORS = {
  P2002: err =>
    new ConflictError('A record with this value already exists.', formatPrismaMeta(err.meta)),
  P2003: err =>
    new ConflictError('Operation violates a foreign key constraint.', formatPrismaMeta(err.meta)),
  P2014: err =>
    new ConflictError('Operation violates a required relation.', formatPrismaMeta(err.meta)),
  P2025: () => new NotFoundError('The requested record was not found.'),
};

const TOKEN_ERROR_NAMES = new Set(['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError']);

function formatPrismaMeta(meta) {
  const field = Array.isArray(meta?.target) ? meta.target.join(', ') : (meta?.target ?? undefined);
  if (!field) return [];
  return [{ field, message: `Conflicting value on field: ${field}` }];
}

function toApiError(err) {
  if (err instanceof ApiError) return err;

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const mapper = PRISMA_KNOWN_ERRORS[err.code];
    return mapper ? mapper(err) : new InternalError();
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return new ValidationError('Invalid data provided to the database.');
  }

  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientUnknownRequestError ||
    err instanceof Prisma.PrismaClientRustPanicError
  ) {
    return new InternalError();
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

function buildErrorBody(apiError) {
  const body = {
    success: false,
    error: {
      code: apiError.code,
      message: apiError.message,
      details: apiError.details ?? [],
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
  res.status(apiError.statusCode).json(buildErrorBody(apiError));
}

export default errorHandler;
