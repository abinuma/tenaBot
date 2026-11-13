import { createLogger } from '../../config/logger.js';
import telegramNotifier from './telegram.notifier.js';

const log = createLogger('notification-service');

export class NotificationService {
  /**
   * Send a question-response notification to a Telegram user.
   *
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
