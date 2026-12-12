import config from './config.js';
import { createLogger } from './utils/logger.js';

const log = createLogger('api-client');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export class ApiClientError extends Error {
  constructor(message, { status, code, requestId, cause } = {}) {
    super(message, { cause });
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

function networkErrorCode(cause) {
  const seen = new Set();
  let current = cause;
  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current);
    const code = current.code;
    if (['ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT', 'ABORT_ERR'].includes(code)
      || current.name === 'TimeoutError' || current.name === 'AbortError') {
      return 'NETWORK_TIMEOUT';
    }
    if (['ENOTFOUND', 'EAI_AGAIN', 'EAI_FAIL'].includes(code)) return 'NETWORK_DNS_ERROR';
    current = current.cause;
  }
  return 'NETWORK_CONNECTION_ERROR';
}

function isColdStartError(error) {
  if (!(error instanceof ApiClientError)) return false;
  // Render free tier returns 502/503/504 when spinning up
  if (error.status === 502 || error.status === 503 || error.status === 504) return true;
  // Render returns HTML (<!DOCTYPE ...) on 5xx during spin-up, which fails JSON parse
  if (error.code === 'INVALID_API_RESPONSE' && (error.status === undefined || error.status >= 500)) return true;
  // Network connection or timeout while waiting for spin-up
  if (error.code === 'NETWORK_TIMEOUT' || error.code === 'NETWORK_CONNECTION_ERROR') return true;
  return false;
}

async function executeAttempt(url, { method, body, signal }) {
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
    throw new ApiClientError('Could not reach the TenaLink API', {
      code: networkErrorCode(cause),
      cause,
    });
  }

  let payload;
  try {
    payload = await response.json();
  } catch (cause) {
    throw new ApiClientError('The TenaLink API returned an invalid response', {
      status: response.status,
      code: 'INVALID_API_RESPONSE',
      cause,
    });
  }

  if (!response.ok) {
    throw new ApiClientError(payload?.error?.message || `API request failed (${response.status})`, {
      status: response.status,
      code: payload?.error?.code,
      requestId: payload?.error?.requestId,
    });
  }

  return payload;
}

async function requestEnvelope(path, {
  method = 'GET',
  body,
  signal,
  retries = config.apiMaxRetries,
  retryDelayMs = config.apiRetryDelayMs,
} = {}) {
  const url = new URL(path.replace(/^\//, ''), `${config.apiBaseUrl}/`);
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const payload = await executeAttempt(url, { method, body, signal });
      if (attempt > 0) {
        log.info({ path, attempt }, 'TenaLink API is now online and responded successfully');
      }
      return payload;
    } catch (error) {
      lastError = error;

      if (!isColdStartError(error) || attempt >= retries || signal?.aborted) {
        throw lastError;
      }

      log.warn(
        { path, attempt: attempt + 1, maxRetries: retries, status: error.status, code: error.code },
        'TenaLink API is waking up from sleep / cold start. Retrying in background...'
      );

      await sleep(retryDelayMs);
    }
  }

  throw lastError;
}

async function request(path, options) {
  const payload = await requestEnvelope(path, options);
  return payload?.data ?? payload;
}

const apiClient = Object.freeze({
  request,
  requestEnvelope,
  listLanguages: () => request('/api/v1/languages'),
  listSystemTexts: langCode => {
    const query = langCode ? `?lang=${encodeURIComponent(langCode)}` : '';
    return request(`/api/v1/system-texts${query}`);
  },
  listProfileOptions: (type, langCode) =>
    request(`/api/v1/profile-options/${type}?lang=${encodeURIComponent(langCode)}`),
  getAppDownloadSettings: (langCode, gender) =>
    request(`/api/v1/app-download-settings?lang=${encodeURIComponent(langCode)}&gender=${encodeURIComponent(gender)}`),
  getQuestionSubmissionSettings: langCode =>
    request(`/api/v1/question-submission-settings?lang=${encodeURIComponent(langCode)}`),
  listCategories: (langCode, telegramChatId) => {
    const query = new URLSearchParams({ lang: langCode });
    if (telegramChatId) query.set('telegramChatId', String(telegramChatId));
    return request(`/api/v1/categories?${query}`);
  },
  listPublishedContent: async ({ categoryId, categoryIds, contentType, langCode, page = 1, limit }) => {
    const query = new URLSearchParams({
      lang: langCode,
      page: String(page),
    });
    if (categoryId) query.set('categoryId', categoryId);
    if (categoryIds?.length) query.set('categoryIds', categoryIds.join(','));
    if (contentType) query.set('contentType', contentType);
    if (limit !== undefined) query.set('limit', String(limit));

    const payload = await requestEnvelope(`/api/v1/content/published?${query}`);
    return {
      content: Array.isArray(payload?.data) ? payload.data : [],
      pagination: payload?.meta ?? null,
    };
  },
  getUser: telegramChatId => request(`/api/v1/users/${encodeURIComponent(telegramChatId)}/profile`),
  registerUser: (telegramChatId, langCode, telegramProfile = {}) =>
    request('/api/v1/users/register', {
      method: 'POST',
      body: { telegramChatId: String(telegramChatId), langCode, ...telegramProfile },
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
  pingWakeup: () => {
    // Fire-and-forget: wakes up Render API service without blocking (90s timeout to allow full cold start)
    fetch(`${config.apiBaseUrl}/health`, { signal: AbortSignal.timeout(90_000) }).catch(() => {});
  },
  health: async () => {
    try {
      const result = await request('/health', { retries: 0 });
      return result?.status === 'healthy';
    } catch {
      return false;
    }
  },
  healthDetails: async () => {
    try {
      const result = await request('/health', { retries: 0 });
      return { healthy: result?.status === 'healthy' };
    } catch (error) {
      if (error instanceof ApiClientError) {
        return {
          healthy: false,
          code: error.code,
          message: error.message,
          requestId: error.requestId,
        };
      }
      return { healthy: false, code: 'UNKNOWN_ERROR' };
    }
  },
});

export default apiClient;
