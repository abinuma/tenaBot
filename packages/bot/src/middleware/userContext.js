import { ApiClientError } from '../apiClient.js';
import apiClient from '../apiClient.js';

const usersByChatId = new Map();

export async function userContext(ctx, next) {
  // The user API accepts positive Telegram user IDs; group chat IDs are negative.
  if (ctx.chat?.type !== 'private' || !ctx.chat.id) return next();

  const telegramChatId = String(ctx.chat.id);
  let user = usersByChatId.get(telegramChatId);

  if (!user) {
    try {
      user = await apiClient.getUser(telegramChatId);
    } catch (error) {
      if (!(error instanceof ApiClientError) || error.status !== 404) throw error;
      user = await apiClient.registerUser(telegramChatId, 'en');
    }
    usersByChatId.set(telegramChatId, user);
  }

  ctx.state.user = user;
  ctx.state.telegramChatId = telegramChatId;
  return next();
}

export function updateCachedUser(user) {
  if (user?.telegramChatId) {
    usersByChatId.set(String(user.telegramChatId), user);
  }
}

export default userContext;
