import { describe, expect, it } from 'vitest';
import {
  ApiError,
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  InternalError,
  NotFoundError,
  RateLimitError,
  ServiceUnavailableError,
  DatabaseOperationError,
  ValidationError,
} from '../../src/utils/apiError.js';
import { toApiError } from '../../src/middleware/errorHandler.js';

describe('API errors', () => {
  it.each([
    [ValidationError, 400, 'VALIDATION_ERROR'],
    [AuthenticationError, 401, 'AUTHENTICATION_ERROR'],
    [AuthorizationError, 403, 'AUTHORIZATION_ERROR'],
    [NotFoundError, 404, 'NOT_FOUND'],
    [ConflictError, 409, 'CONFLICT'],
    [RateLimitError, 429, 'RATE_LIMIT_EXCEEDED'],
    [InternalError, 500, 'INTERNAL_ERROR'],
  ])('constructs %s with stable status and code', (ErrorType, statusCode, code) => {
    const error = new ErrorType('example', [{ field: 'name', message: 'invalid' }]);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ statusCode, code, message: 'example' });
    expect(error.details).toEqual([{ field: 'name', message: 'invalid' }]);
  });

  it('keeps cause information available', () => {
    const cause = new Error('database down');
    expect(new ApiError({ statusCode: 500, code: 'TEST', message: 'failed', cause }).cause).toBe(cause);
  });

  it('constructs dependency and database errors with stable public codes', () => {
    expect(new ServiceUnavailableError('Database is offline', 'DATABASE_UNAVAILABLE'))
      .toMatchObject({ statusCode: 503, code: 'DATABASE_UNAVAILABLE' });
    expect(new DatabaseOperationError())
      .toMatchObject({ statusCode: 500, code: 'DATABASE_ERROR' });
  });

  it('classifies Neon connection failures without returning driver details', () => {
    const wrapped = new Error('Database request failed');
    wrapped.cause = Object.assign(new Error('Received network error or non-101 status code.'), {
      name: 'ErrorEvent',
    });

    expect(toApiError(wrapped)).toMatchObject({
      statusCode: 503,
      code: 'DATABASE_UNAVAILABLE',
      message: expect.stringContaining('temporarily unavailable'),
    });
  });

  it('distinguishes database credential and timeout errors', () => {
    expect(toApiError(Object.assign(new Error('authentication failed'), { code: 'P1000' })))
      .toMatchObject({ statusCode: 503, code: 'DATABASE_AUTHENTICATION_FAILED' });
    expect(toApiError(Object.assign(new Error('database request timed out'), { code: 'P1002' })))
      .toMatchObject({ statusCode: 503, code: 'DATABASE_TIMEOUT' });
  });
});
