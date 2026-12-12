import { ApiClientError } from '../apiClient.js';
import apiClient from '../apiClient.js';
import { DEFAULT_LANGUAGE, MAX_TRACKED_CHATS } from '../utils/constants.js';
import { createLogger } from '../utils/logger.js';
import { getLanguages } from '../utils/languages.js';

const log = createLogger('user-context');

const usersByChatId = new Map();

// After a failed lookup the API is considered unreachable for a short while, so a
// single outage does not turn every incoming message into a doomed request.
const RETRY_BACKOFF_MS = 15_000;
let retryAfter = 0;

function remember(chatId, user) {
  if (usersByChatId.has(chatId)) {
    usersByChatId.delete(chatId);
  } else if (usersByChatId.size >= MAX_TRACKED_CHATS) {
    const oldest = usersByChatId.keys().next().value;
    if (oldest !== undefined) usersByChatId.delete(oldest);
  }
  usersByChatId.set(chatId, user);
}

function noteFailure() {
  retryAfter = Date.now() + RETRY_BACKOFF_MS;
}

function noteSuccess() {
  retryAfter = 0;
}

function isApiBackedOff() {
  return Date.now() < retryAfter;
}

// Telegram exposes these profile fields on every update. The Telegram user ID is
// kept separately from the chat ID so the admin dashboard can display it directly;
// phone numbers are not exposed by Telegram and are never requested from users.
const TELEGRAM_PROFILE_KEYS = ['telegramUserId', 'telegramUsername', 'firstName', 'lastName'];

function telegramProfile(ctx) {
  const profile = {
    telegramUsername: ctx.from?.username ?? null,
    firstName: ctx.from?.first_name ?? null,
    lastName: ctx.from?.last_name ?? null,
  };
  if (ctx.from?.id != null) profile.telegramUserId = String(ctx.from.id);
  return profile;
}

function telegramProfileChanged(user, profile) {
  return TELEGRAM_PROFILE_KEYS.some(
    key => (user?.[key] ?? null) !== (profile[key] ?? null)
  );
}

export async function userContext(ctx, next) {
  // The user API accepts positive Telegram user IDs; group chat IDs are negative.
  if (ctx.chat?.type !== 'private' || !ctx.chat.id) return next();

  const telegramChatId = String(ctx.chat.id);
  ctx.state.telegramChatId = telegramChatId;
  const profile = ctx.from ? telegramProfile(ctx) : null;

  const cached = usersByChatId.get(telegramChatId);
  if (cached) {
    ctx.state.user = cached;
    if (profile && telegramProfileChanged(cached, profile)) {
      try {
        const updated = await apiClient.registerUser(telegramChatId, cached.langCode, profile);
        noteSuccess();
        remember(telegramChatId, updated);
        ctx.state.user = updated;
      } catch (error) {
        // A failed profile refresh must never block the user's current interaction.
        log.warn({ err: error }, 'Could not refresh Telegram profile information');
      }
    } else {
      remember(telegramChatId, cached);
    }
    return next();
  }

  // Without a user record the handlers fall back to the default language and the
  // friendly error middleware takes over, so registration never blocks the message.
  if (isApiBackedOff()) return next();

  try {
    let user;
    try {
      user = await apiClient.getUser(telegramChatId);
    } catch (error) {
      if (!(error instanceof ApiClientError) || error.status !== 404) throw error;
      const languages = await getLanguages({ force: true });
      const defaultLanguage = languages.find(language => language.code === DEFAULT_LANGUAGE) ?? languages[0];
      if (!defaultLanguage) throw new Error('No active language is available for new users.');
      user = await apiClient.registerUser(telegramChatId, defaultLanguage.code, profile ?? {});
    }

    if (profile && telegramProfileChanged(user, profile)) {
      try {
        user = await apiClient.registerUser(telegramChatId, user.langCode, profile);
      } catch (error) {
        // Keep the stored user context; the refresh is retried on the next update.
        log.warn({ err: error }, 'Could not store Telegram profile information');
      }
    }
    noteSuccess();
    remember(telegramChatId, user);
    ctx.state.user = user;
  } catch (error) {
    noteFailure();
    log.warn({ err: error }, 'Could not load user context; API retry is temporarily backed off');
  }

  return next();
}

export function updateCachedUser(user) {
  if (user?.telegramChatId) {
    const chatId = String(user.telegramChatId);
    remember(chatId, user);
    noteSuccess();
  }
}

export function forgetCachedUser(telegramChatId) {
  if (telegramChatId) usersByChatId.delete(String(telegramChatId));
}

export default userContext;
