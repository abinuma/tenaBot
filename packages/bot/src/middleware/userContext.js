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

export async function userContext(ctx, next) {
  // The user API accepts positive Telegram user IDs; group chat IDs are negative.
  if (ctx.chat?.type !== 'private' || !ctx.chat.id) return next();

  const telegramChatId = String(ctx.chat.id);
  ctx.state.telegramChatId = telegramChatId;

  const cached = usersByChatId.get(telegramChatId);
  if (cached) {
    remember(telegramChatId, cached);
    ctx.state.user = cached;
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
      user = await apiClient.registerUser(telegramChatId, defaultLanguage.code);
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
