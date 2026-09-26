import { ApiClientError } from '../apiClient.js';

export const FRIENDLY_ERROR =
  'Sorry, TenaLink cannot reach its service right now. Please try again in a moment. 🙏';

export const RATE_LIMIT_ERROR =
  'You are going a little fast. Please wait a minute before trying again.';

export const GENERIC_ERROR = 'Something went wrong on our side. Please try again.';

/**
 * Maps an API failure to text a user can act on. Unknown failures never leak their
 * message, status or stack into the chat.
 */
export function describeApiError(error) {
  if (!(error instanceof ApiClientError)) return GENERIC_ERROR;
  if (error.status === 429) return RATE_LIMIT_ERROR;
  if (error.status === 400 || error.status === 404) return error.message;
  return FRIENDLY_ERROR;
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
    console.warn('Failed to send a message to Telegram:', sendError?.message ?? sendError);
  }
}

export function friendlyErrorHandler(error, ctx) {
  console.error(`Bot error while handling ${ctx?.updateType ?? 'unknown'}:`, error);
  return replySafely(ctx, describeApiError(error));
}

/** Wraps a handler so API failures become a friendly message instead of a crash. */
export function withFriendlyErrors(handler) {
  return async (ctx, next) => {
    try {
      return await handler(ctx, next);
    } catch (error) {
      console.error(`Bot error while handling ${ctx?.updateType ?? 'unknown'}:`, error);
      return replySafely(ctx, describeApiError(error));
    }
  };
}

export default friendlyErrorHandler;
