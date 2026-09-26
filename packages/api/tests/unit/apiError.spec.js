import { describe, expect, it } from 'vitest';
import {
  ApiError,
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  InternalError,
  NotFoundError,
  RateLimitError,
  ValidationError,
} from '../../src/utils/apiError.js';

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
});
