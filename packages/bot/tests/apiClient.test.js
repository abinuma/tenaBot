import { afterEach, describe, expect, it, vi } from 'vitest';
import apiClient, { ApiClientError } from '../src/apiClient.js';
import { describeApiError, GENERIC_ERROR, RATE_LIMIT_ERROR } from '../src/middleware/errorHandler.js';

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

  it('maps 400 and 404 error messages to localized user-friendly messages', () => {
    const error400 = new ApiClientError('Invalid chat ID', { status: 400 });
    expect(describeApiError(error400)).toContain('invalid');

    const error404 = new ApiClientError('User not found', { status: 404 });
    expect(describeApiError(error404)).toContain('not available');
  });

  it('maps unexpected server errors to a referenceable service error', () => {
    const error500 = new ApiClientError('Internal Server Error', { status: 500 });
    expect(describeApiError(error500)).toContain('temporary server error');
  });

  it.each([
    ['NETWORK_CONNECTION_ERROR', 'check your internet connection'],
    ['NETWORK_TIMEOUT', 'timed out'],
    ['DATABASE_UNAVAILABLE', 'database is currently unreachable'],
    ['DATABASE_AUTHENTICATION_FAILED', 'could not authenticate'],
    ['DATABASE_TIMEOUT', 'database took too long'],
    ['DATABASE_ERROR', 'processing your request'],
  ])('gives a specific message for %s', (code, expectedMessage) => {
    expect(describeApiError(new ApiClientError('Internal Server Error', { status: 503, code })))
      .toContain(expectedMessage);
  });

  it('includes the API request reference for unexpected server errors', () => {
    expect(describeApiError(new ApiClientError('Internal Server Error', {
      status: 500,
      code: 'INTERNAL_ERROR',
      requestId: 'req-123',
    }))).toContain('req-123');
  });

  it('maps unknown non-ApiClientError instances to GENERIC_ERROR', () => {
    const genericError = new Error('Random system exception');
    expect(describeApiError(genericError)).toBe(GENERIC_ERROR);
  });
});

describe('apiClient HTTP behavior', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the bot key and unwraps a successful API envelope', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { id: 'user-17' } }), { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiClient.getUser('17 / 18')).resolves.toEqual({ id: 'user-17' });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0];
    expect(url.pathname).toContain(encodeURIComponent('17 / 18'));
    expect(options.headers['X-API-Key']).toBeTruthy();
  });

  it('maps API error envelopes to ApiClientError with status and code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: {
          message: 'Language is inactive',
          code: 'VALIDATION_ERROR',
          requestId: 'request-9',
        } }), {
          status: 400,
        })
      )
    );

    await expect(apiClient.listCategories('en')).rejects.toMatchObject({
      name: 'ApiClientError',
      message: 'Language is inactive',
      status: 400,
      code: 'VALIDATION_ERROR',
      requestId: 'request-9',
    });
  });

  it('maps network failures and invalid JSON responses into stable client errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('socket closed')));
    await expect(apiClient.health()).resolves.toBe(false);
    await expect(apiClient.getUser('17')).rejects.toMatchObject({
      name: 'ApiClientError',
      message: 'Could not reach the TenaLink API',
      code: 'NETWORK_CONNECTION_ERROR',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('not-json', { status: 502 }))
    );
    await expect(apiClient.getUser('17')).rejects.toMatchObject({
      name: 'ApiClientError',
      message: 'The TenaLink API returned an invalid response',
      status: 502,
    });
  });

  it('retries cold-start 502 HTML responses and recovers when the API wakes up', async () => {
    let callCount = 0;
    const fetchMock = vi.fn().mockImplementation(async () => {
      callCount++;
      if (callCount === 1) {
        return new Response('<!DOCTYPE html><html>Service starting...</html>', { status: 502 });
      }
      return new Response(JSON.stringify({ success: true, data: { id: 'recovered-user' } }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = await apiClient.request('/api/v1/users/recovered-user/profile', {
      retries: 3,
      retryDelayMs: 5,
    });
    expect(user).toEqual({ id: 'recovered-user' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('returns the database diagnosis during the startup health check', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        success: false,
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'The database server is unreachable.',
          requestId: 'request-db-1',
        },
      }), { status: 503 })
    ));

    await expect(apiClient.healthDetails()).resolves.toMatchObject({
      healthy: false,
      code: 'DATABASE_UNAVAILABLE',
      message: 'The database server is unreachable.',
      requestId: 'request-db-1',
    });
  });
});
