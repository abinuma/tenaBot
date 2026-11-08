import { ApiClientError } from '../apiClient.js';
import { FALLBACK_LANGUAGE } from '../utils/constants.js';
import { t } from '../i18n/index.js';
import { resolveChatLanguage } from '../session/chatSession.js';
import { createLogger } from '../utils/logger.js';

const log = createLogger('errors');

// The English text is the fallback catalog, so these stay byte-identical to the strings
// the bot has always replied with and remain safe to compare against in tests.
export const FRIENDLY_ERROR = t(FALLBACK_LANGUAGE, 'errors.unreachable');

export const RATE_LIMIT_ERROR = t(FALLBACK_LANGUAGE, 'errors.rateLimit');

export const GENERIC_ERROR = t(FALLBACK_LANGUAGE, 'errors.generic');

/**
 * Maps an API failure to text a user can act on. Unknown failures never leak their
 * message, status or stack into the chat. Validation and not-found messages come from
 * the API and are already in English, so they are passed through unchanged.
 */
export function describeApiError(error, langCode) {
  if (!(error instanceof ApiClientError)) return t(langCode, 'errors.generic');
  if (error.status === 429) return t(langCode, 'errors.rateLimit');
  if (error.status === 400) return t(langCode, 'errors.invalidInput');
  if (error.status === 404) return t(langCode, 'content.unavailable');
  if (error.code === 'NETWORK_TIMEOUT' || error.code === 'DATABASE_TIMEOUT') {
    return t(langCode, error.code === 'DATABASE_TIMEOUT' ? 'errors.databaseTimeout' : 'errors.networkTimeout');
  }
  if (error.code === 'NETWORK_DNS_ERROR') return t(langCode, 'errors.networkDns');
  if (error.code === 'NETWORK_CONNECTION_ERROR') return t(langCode, 'errors.networkConnection');
  if (error.code === 'DATABASE_UNAVAILABLE') {
    return t(langCode, 'errors.databaseUnavailable', { requestId: error.requestId || 'unavailable' });
  }
  if (error.code === 'DATABASE_AUTHENTICATION_FAILED') {
    return t(langCode, 'errors.databaseAuthentication', { requestId: error.requestId || 'unavailable' });
  }
  if (error.code === 'DATABASE_ERROR') {
    return t(langCode, 'errors.databaseFailure', { requestId: error.requestId || 'unavailable' });
  }
  if (error.code === 'INVALID_API_RESPONSE') return t(langCode, 'errors.invalidResponse');
  if (error.code === 'AUTHENTICATION_ERROR' || error.code === 'AUTHORIZATION_ERROR') {
    return t(langCode, 'errors.serviceConfiguration');
  }
  if (error.status >= 500 || error.code === 'INTERNAL_ERROR') {
    return t(langCode, 'errors.serviceFailure', { requestId: error.requestId || 'unavailable' });
  }
  return t(langCode, 'errors.unreachable');
}

/**
 * Sends a friendly reply, swallowing Telegram-side failures (deleted chat, flood, …).
 * Groups only get a reply when an inline keyboard is attached, so an error never
 * interrupts an existing group conversation.
 */
export async function replySafely(ctx, text, extra) {
  const isPrivate = ctx?.chat?.type === 'private';
  if (!isPrivate && !extra?.reply_markup) return;
  try {
    await ctx.reply(text, extra);
  } catch (sendError) {
    log.warn({ err: sendError }, 'Failed to send a Telegram reply');
  }
}

export function friendlyErrorHandler(error, ctx) {
  log.error({ err: error, updateType: ctx?.updateType ?? 'unknown' }, 'Unhandled bot update error');
  return replySafely(ctx, describeApiError(error, resolveChatLanguage(ctx)));
}

/** Wraps a handler so API failures become a friendly message instead of a crash. */
export function withFriendlyErrors(handler) {
  return async (ctx, next) => {
    try {
      return await handler(ctx, next);
    } catch (error) {
      log.error({ err: error, updateType: ctx?.updateType ?? 'unknown' }, 'Bot handler failed');
      return replySafely(ctx, describeApiError(error, resolveChatLanguage(ctx)));
    }
  };
}

export default friendlyErrorHandler;
