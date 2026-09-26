import { afterEach, describe, expect, it, vi } from 'vitest';
import apiClient, { ApiClientError } from '../src/apiClient.js';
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
        new Response(JSON.stringify({ error: { message: 'Language is inactive', code: 'VALIDATION_ERROR' } }), {
          status: 400,
        })
      )
    );

    await expect(apiClient.listCategories('en')).rejects.toMatchObject({
      name: 'ApiClientError',
      message: 'Language is inactive',
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  });

  it('maps network failures and invalid JSON responses into stable client errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('socket closed')));
    await expect(apiClient.health()).resolves.toBe(false);
    await expect(apiClient.getUser('17')).rejects.toMatchObject({
      name: 'ApiClientError',
      message: 'Could not reach the TenaLink API',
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
});
