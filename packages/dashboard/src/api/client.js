import { formatErrorMessage } from '../utils/formatError.js';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const API_PREFIX = '/api/v1';
const AUTH_STORAGE_KEY = 'tenalink.dashboard.auth.v1';
let accessToken = null;
let refreshToken = null;
let refreshPromise = null;
let unauthorizedHandler = null;

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', details = null, requestId } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

function readStoredTokens() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(AUTH_STORAGE_KEY) || 'null');
    return stored && typeof stored.accessToken === 'string' && typeof stored.refreshToken === 'string'
      ? stored
      : null;
  } catch {
    return null;
  }
}

const storedTokens = typeof window === 'undefined' ? null : readStoredTokens();
accessToken = storedTokens?.accessToken ?? null;
refreshToken = storedTokens?.refreshToken ?? null;

export function persistTokens(tokens) {
  accessToken = tokens?.accessToken ?? null;
  refreshToken = tokens?.refreshToken ?? null;
  if (typeof window === 'undefined') return;
  if (accessToken && refreshToken) {
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ accessToken, refreshToken }));
  } else {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
  }
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getSessionTokens() {
  return accessToken && refreshToken ? { accessToken, refreshToken } : null;
}

export function clearSessionTokens() {
  persistTokens(null);
}

async function parseResponse(response) {
  if (response.status === 204) return null;
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (response.ok) return null;
    const message = formatErrorMessage(
      { status: response.status },
      `The server returned an unexpected response (${response.status}).`
    );
    throw new ApiError(message, { status: response.status });
  }
  const payload = await response.json();
  if (!response.ok || payload?.success === false) {
    const apiError = payload?.error;
    const code = apiError?.code || 'REQUEST_FAILED';
    const requestId = apiError?.requestId;
    const message = formatErrorMessage(
      { code, status: response.status, message: apiError?.message },
      apiError?.message || `Request failed (${response.status})`
    );

    throw new ApiError(message, {
      status: response.status,
      code,
      details: apiError?.details ?? null,
      requestId,
    });
  }
  if (Object.hasOwn(payload ?? {}, 'meta')) {
    return { items: payload.data, pagination: payload.meta };
  }
  return payload?.data ?? payload;
}

async function rawRequest(path, { body, headers = {}, token = accessToken, ...options } = {}) {
  const requestHeaders = new Headers(headers);
  if (body !== undefined && !(body instanceof FormData)) requestHeaders.set('Content-Type', 'application/json');
  if (token) requestHeaders.set('Authorization', `Bearer ${token}`);
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${API_PREFIX}${path}`, {
      ...options,
      credentials: 'include',
      headers: requestHeaders,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    });
  } catch (error) {
    const message = formatErrorMessage(error, 'Connection failed. Please check your network.');
    throw new ApiError(message, { details: error });
  }
  return parseResponse(response);
}

async function renewSession() {
  if (!refreshToken) throw new ApiError('Session expired. Please sign in again.', { status: 401, code: 'SESSION_EXPIRED' });
  if (!refreshPromise) {
    refreshPromise = rawRequest('/auth/refresh', { method: 'POST', body: { refreshToken }, token: null })
      .then(tokens => {
        if (!tokens?.accessToken || !tokens?.refreshToken) throw new ApiError('Invalid session. Please sign in again.', { code: 'INVALID_SESSION' });
        persistTokens(tokens);
        return tokens.accessToken;
      })
      .catch(error => {
        clearSessionTokens();
        unauthorizedHandler?.();
        throw error;
      })
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

export async function apiRequest(path, options = {}) {
  try {
    return await rawRequest(path, options);
  } catch (error) {
    if (error.status !== 401 || options.skipRefresh || path === '/auth/login' || path === '/auth/refresh') throw error;
    const token = await renewSession();
    return rawRequest(path, { ...options, token, skipRefresh: true });
  }
}

export const authApi = {
  async beginLogin(email, sendSetupLink = false) {
    return rawRequest('/auth/login/start', { method: 'POST', body: { email, sendSetupLink }, token: null });
  },
  async login({ email, password }) {
    const tokens = await rawRequest('/auth/login', { method: 'POST', body: { email, password }, token: null });
    if (!tokens?.accessToken || !tokens?.refreshToken) throw new ApiError('Invalid session. Please sign in again.', { code: 'INVALID_SESSION' });
    persistTokens(tokens);
    return tokens;
  },
  async completeAccountSetup({ token, password, confirmPassword }) {
    const result = await rawRequest('/auth/account-setup/complete', {
      method: 'POST',
      body: { token, password, confirmPassword },
      token: null,
    });
    if (result?.accessToken && result?.refreshToken) {
      persistTokens(result);
    }
    return result;
  },
  startGoogleLogin() {
    window.location.assign(`${API_BASE_URL}${API_PREFIX}/auth/google`);
  },
  async completeGoogleLogin() {
    const tokens = await rawRequest('/auth/refresh', { method: 'POST', body: {}, token: null });
    if (!tokens?.accessToken || !tokens?.refreshToken) throw new ApiError('Invalid session. Please sign in again.', { code: 'INVALID_SESSION' });
    persistTokens(tokens);
    return tokens;
  },
  async refresh() {
    return renewSession();
  },
  async me() {
    return apiRequest('/auth/me');
  },
  async logout() {
    const token = refreshToken;
    clearSessionTokens();
    if (!token) return;
    try {
      await rawRequest('/auth/logout', { method: 'POST', body: { refreshToken: token }, token: null });
    } catch (error) {
      if (error.status !== 401) throw error;
    }
  },
};

export const staffApi = {
  async revokeSessions(staffId) {
    return apiRequest(`/staff/${staffId}/revoke-sessions`, { method: 'POST' });
  },
};

export { API_BASE_URL };
