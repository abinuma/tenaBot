import config from './config.js';

export class ApiClientError extends Error {
  constructor(message, { status, code, cause } = {}) {
    super(message, { cause });
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function requestEnvelope(path, { method = 'GET', body, signal } = {}) {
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

  return payload;
}

async function request(path, options) {
  const payload = await requestEnvelope(path, options);
  return payload?.data ?? payload;
}

const apiClient = Object.freeze({
  request,
  requestEnvelope,
  listLanguages: () => request('/api/v1/languages'),
  listProfileOptions: (type, langCode) =>
    request(`/api/v1/profile-options/${type}?lang=${encodeURIComponent(langCode)}`),
  listCategories: (langCode, telegramChatId) => {
    const query = new URLSearchParams({ lang: langCode });
    if (telegramChatId) query.set('telegramChatId', String(telegramChatId));
    return request(`/api/v1/categories?${query}`);
  },
  listPublishedContent: async ({ categoryId, categoryIds, contentType, rootContent = false, langCode, page = 1, limit }) => {
    const query = new URLSearchParams({
      lang: langCode,
      page: String(page),
    });
    if (categoryId) query.set('categoryId', categoryId);
    if (categoryIds?.length) query.set('categoryIds', categoryIds.join(','));
    if (contentType) query.set('contentType', contentType);
    if (rootContent) query.set('rootContent', 'true');
    if (limit !== undefined) query.set('limit', String(limit));

    const payload = await requestEnvelope(`/api/v1/content/published?${query}`);
    return {
      content: Array.isArray(payload?.data) ? payload.data : [],
      pagination: payload?.meta ?? null,
    };
  },
  getUser: telegramChatId => request(`/api/v1/users/${encodeURIComponent(telegramChatId)}/profile`),
  registerUser: (telegramChatId, langCode) =>
    request('/api/v1/users/register', {
      method: 'POST',
      body: { telegramChatId: String(telegramChatId), langCode },
    }),
  createQuestion: ({ telegramChatId, langCode, body, categoryId }) =>
    request('/api/v1/questions', {
      method: 'POST',
      body: {
        telegramChatId: String(telegramChatId),
        langCode,
        body,
        ...(categoryId ? { categoryId } : {}),
      },
    }),
  updateUserProfile: (telegramChatId, profile) =>
    request(`/api/v1/users/${encodeURIComponent(telegramChatId)}/profile`, {
      method: 'PATCH',
      body: profile,
    }),
  resetUserProfile: telegramChatId =>
    request(`/api/v1/users/${encodeURIComponent(telegramChatId)}/profile`, { method: 'DELETE' }),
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
