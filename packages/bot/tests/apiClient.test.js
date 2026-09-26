import { describe, expect, it } from 'vitest';
import { ApiClientError } from '../src/apiClient.js';
import { describeApiError, FRIENDLY_ERROR, GENERIC_ERROR, RATE_LIMIT_ERROR } from '../src/middleware/errorHandler.js';

describe('ApiClientError & Error Handler', () => {
  it('creates ApiClientError with status and code', () => {
    const error = new ApiClientError('Not found', { status: 404, code: 'NOT_FOUND' });
    expect(error.name).toBe('ApiClientError');
    expect(error.message).toBe('Not found');
    expect(error.status).toBe(404);
    expect(error.code).toBe('NOT_FOUND');
  });

  it('maps rate limit error 429 to RATE_LIMIT_ERROR text', () => {
    const error = new ApiClientError('Too many requests', { status: 429 });
    expect(describeApiError(error)).toBe(RATE_LIMIT_ERROR);
  });

  it('maps 400 and 404 error messages directly to user', () => {
    const error400 = new ApiClientError('Invalid chat ID', { status: 400 });
    expect(describeApiError(error400)).toBe('Invalid chat ID');

    const error404 = new ApiClientError('User not found', { status: 404 });
    expect(describeApiError(error404)).toBe('User not found');
  });

  it('maps 500 server errors to FRIENDLY_ERROR text', () => {
    const error500 = new ApiClientError('Internal Server Error', { status: 500 });
    expect(describeApiError(error500)).toBe(FRIENDLY_ERROR);
  });

  it('maps unknown non-ApiClientError instances to GENERIC_ERROR', () => {
    const genericError = new Error('Random system exception');
    expect(describeApiError(genericError)).toBe(GENERIC_ERROR);
  });
});
