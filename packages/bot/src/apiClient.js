import config from './config.js';

export class ApiClientError extends Error {
  constructor(message, { status, code, cause } = {}) {
    super(message, { cause });
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const url = new URL(path.replace(/^\//, ''), `${config.apiBaseUrl}/`);
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        'X-API-Key': config.botApiKey,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: signal ?? AbortSignal.timeout(config.apiTimeoutMs),
    });
  } catch (cause) {
    throw new ApiClientError('Could not reach the TenaLink API', { cause });
  }

  let payload;
  try {
    payload = await response.json();
  } catch (cause) {
    throw new ApiClientError('The TenaLink API returned an invalid response', {
      status: response.status,
      cause,
    });
  }

  if (!response.ok) {
    throw new ApiClientError(payload?.error?.message || `API request failed (${response.status})`, {
      status: response.status,
      code: payload?.error?.code,
    });
  }

  return payload?.data ?? payload;
}

const apiClient = Object.freeze({
  request,
  listLanguages: () => request('/api/v1/languages'),
  getUser: telegramChatId =>
    request(`/api/v1/users/${encodeURIComponent(telegramChatId)}/profile`),
  registerUser: (telegramChatId, langCode) =>
    request('/api/v1/users/register', {
      method: 'POST',
      body: { telegramChatId: String(telegramChatId), langCode },
    }),
  health: async () => {
    try {
      const result = await request('/health');
      return result?.status === 'healthy';
    } catch {
      return false;
    }
  },
});

export default apiClient;
