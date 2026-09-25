import { createLogger } from '../../config/logger.js';

const log = createLogger('telegram-notifier');

/**
 * Sends a message to a Telegram user via the Bot API.
 *
 * This is intentionally a thin transport — it only knows how to POST
 * to the Telegram sendMessage endpoint. Business logic (disclaimer
 * appending, formatting) happens in the calling service.
 *
 * In a full deployment the BOT_TOKEN would come from config. For now
 * we read it from env directly to keep the notification package
 * decoupled from the API config module.
 */
export class TelegramNotifier {
  constructor(botToken) {
    this.botToken = botToken || process.env.TELEGRAM_BOT_TOKEN;
    this.baseUrl = `https://api.telegram.org/bot${this.botToken}`;
  }

  /**
   * @param {string} chatId  Telegram chat ID of the recipient.
   * @param {string} text    The message body to send.
   * @returns {Promise<object>} Telegram API response body.
   */
  async sendMessage(chatId, text) {
    const url = `${this.baseUrl}/sendMessage`;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: 'HTML',
        }),
      });

      const data = await response.json();

      if (!data.ok) {
        log.error({ chatId, telegramError: data }, 'Telegram sendMessage failed');
      } else {
        log.info({ chatId }, 'Telegram message sent successfully');
      }

      return data;
    } catch (err) {
      log.error({ chatId, err }, 'Failed to call Telegram sendMessage');
      throw err;
    }
  }
}

export default new TelegramNotifier();
