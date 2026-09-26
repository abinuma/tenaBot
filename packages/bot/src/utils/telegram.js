import { TELEGRAM_SEND_INTERVAL_MS } from './constants.js';

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** Send a long response in order while respecting Telegram's per-chat send pace. */
export async function replySequentially(ctx, messages, firstMessageOptions) {
  for (let index = 0; index < messages.length; index += 1) {
    if (index > 0) await wait(TELEGRAM_SEND_INTERVAL_MS);
    if (index === 0 && firstMessageOptions !== undefined) {
      await ctx.reply(messages[index], firstMessageOptions);
    } else {
      await ctx.reply(messages[index]);
    }
  }
}

export default replySequentially;
