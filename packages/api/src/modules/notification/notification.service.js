import { createLogger } from '../../config/logger.js';
import telegramNotifier from './telegram.notifier.js';

const log = createLogger('notification-service');

/**
 * The health disclaimer is config-driven per the golden rules.
 * In production this should come from env (HEALTH_DISCLAIMER) or a DB setting.
 * We read from env with a sensible default so the code is never hardcoded.
 */
const HEALTH_DISCLAIMER =
  process.env.HEALTH_DISCLAIMER ||
  '⚠️ Disclaimer: This information is for general health education only and does not replace professional medical advice. Please consult a qualified healthcare provider for personal health concerns.';

export class NotificationService {
  /**
   * Send a question-response notification to a Telegram user.
   *
   * Auto-appends the configured health disclaimer.
   *
   * @param {string} telegramChatId  Recipient chat ID.
   * @param {object} params
   * @param {string} params.questionBody  The original question text.
   * @param {string} params.responseBody  The staff response text.
   */
  async sendQuestionResponse(telegramChatId, { questionBody, responseBody }) {
    const message = [
      '<b>📩 Your question has been answered!</b>',
      '',
      `<b>Your question:</b>`,
      questionBody,
      '',
      `<b>Answer:</b>`,
      responseBody,
      '',
      `<i>${HEALTH_DISCLAIMER}</i>`,
    ].join('\n');

    try {
      await telegramNotifier.sendMessage(telegramChatId, message);
      log.info({ telegramChatId }, 'Question response notification sent');
    } catch (err) {
      // Log the error but do not crash the caller — notification delivery
      // failures should not roll back the question-response transaction.
      log.error({ telegramChatId, err }, 'Failed to send question response notification');
    }
  }
}

export default new NotificationService();
