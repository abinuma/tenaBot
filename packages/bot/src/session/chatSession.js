import { DEFAULT_LANGUAGE, MAX_TRACKED_CHATS } from '../utils/constants.js';

const sessions = new Map();

function chatKey(chatId) {
  return String(chatId);
}

function remember(chatId) {
  const key = chatKey(chatId);
  if (!sessions.has(key)) {
    if (sessions.size >= MAX_TRACKED_CHATS) {
      const oldest = sessions.keys().next().value;
      if (oldest !== undefined) sessions.delete(oldest);
    }
    sessions.set(key, {});
  } else {
    // Refresh insertion order so eviction drops the least recently used chat.
    const existing = sessions.get(key);
    sessions.delete(key);
    sessions.set(key, existing);
  }
  return key;
}

export function getChatSession(chatId) {
  if (chatId === undefined || chatId === null) return undefined;
  return sessions.get(chatKey(chatId));
}

export function updateChatSession(chatId, patch) {
  if (chatId === undefined || chatId === null) return {};
  const key = remember(chatId);
  const session = { ...sessions.get(key), ...patch, updatedAt: Date.now() };
  sessions.set(key, session);
  return session;
}

export function clearChatSession(chatId) {
  if (chatId === undefined || chatId === null) return;
  sessions.delete(chatKey(chatId));
}

export function resetChatSessions() {
  sessions.clear();
}

/**
 * Language priority: explicit override → API-backed user preference → the language
 * remembered for this chat → the default. The user record wins so that a language
 * switch applies immediately.
 */
export function resolveChatLanguage(ctx, override) {
  if (override) return override;
  return ctx?.state?.user?.langCode ?? getChatSession(ctx?.chat?.id)?.language ?? DEFAULT_LANGUAGE;
}
