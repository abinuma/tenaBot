import { TELEGRAM_SEND_INTERVAL_MS } from './constants.js';

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Send a long response in order while respecting Telegram's per-chat send pace.
 *
 * Options like `parse_mode` are applied to **every** chunk so formatting is
 * consistent across splits, while `reply_markup` (inline keyboard) is attached
 * only to the **last** message so navigation buttons appear at the bottom.
 */
export async function replySequentially(ctx, messages, options = {}) {
  const { reply_markup, ...baseOptions } = options;
  const hasBase = Object.keys(baseOptions).length > 0;

  for (let index = 0; index < messages.length; index += 1) {
    if (index > 0) await wait(TELEGRAM_SEND_INTERVAL_MS);

    const isLast = index === messages.length - 1;
    let opts;
    if (isLast && reply_markup) {
      opts = { ...baseOptions, reply_markup };
    } else if (hasBase) {
      opts = baseOptions;
    }

    await ctx.reply(messages[index], opts);
  }
}

export default replySequentially;
