export class ApiError extends Error {
  constructor({ statusCode, code, message, details, cause }) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details ?? [];
    this.isOperational = true;
    if (cause) this.cause = cause;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class ValidationError extends ApiError {
  constructor(message = 'Validation failed', details = []) {
    super({ statusCode: 400, code: 'VALIDATION_ERROR', message, details });
    this.name = 'ValidationError';
  }
}

export class AuthenticationError extends ApiError {
  constructor(message = 'Authentication failed', details = []) {
    super({ statusCode: 401, code: 'AUTHENTICATION_ERROR', message, details });
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends ApiError {
  constructor(message = 'Forbidden', details = []) {
    super({ statusCode: 403, code: 'AUTHORIZATION_ERROR', message, details });
    this.name = 'AuthorizationError';
  }
}

export class NotFoundError extends ApiError {
  constructor(message = 'Resource not found', details = []) {
    super({ statusCode: 404, code: 'NOT_FOUND', message, details });
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends ApiError {
  constructor(message = 'Conflict', details = []) {
    super({ statusCode: 409, code: 'CONFLICT', message, details });
    this.name = 'ConflictError';
  }
}

export class RateLimitError extends ApiError {
  constructor(message = 'Too many requests', details = []) {
    super({ statusCode: 429, code: 'RATE_LIMIT_EXCEEDED', message, details });
    this.name = 'RateLimitError';
  }
}

export class InternalError extends ApiError {
  constructor(message = 'Internal server error', details = []) {
    super({ statusCode: 500, code: 'INTERNAL_ERROR', message, details });
    this.name = 'InternalError';
  }
}

export class ServiceUnavailableError extends ApiError {
  constructor(message, code = 'SERVICE_UNAVAILABLE') {
    super({ statusCode: 503, code, message });
    this.name = 'ServiceUnavailableError';
  }
}

export class DatabaseOperationError extends ApiError {
  constructor() {
    super({
      statusCode: 500,
      code: 'DATABASE_ERROR',
      message: 'A database operation failed. Contact support if the problem continues.',
    });
    this.name = 'DatabaseOperationError';
  }
}
