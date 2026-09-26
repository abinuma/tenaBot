import config from '../config.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { BUTTON } from '../utils/constants.js';

const ASSISTANCE_MESSAGE = [
  '🆘 Help and urgent health concerns',
  '',
  config.healthDisclaimer,
  '',
  'For non-urgent health questions, use “❓ Ask a Question” to contact the TenaLink support team.',
].join('\n');

export function registerAssistanceHandlers(bot) {
  bot.command(
    'help',
    withFriendlyErrors(ctx => ctx.reply(ASSISTANCE_MESSAGE))
  );

  bot.hears(
    BUTTON.assistance,
    withFriendlyErrors(ctx => ctx.reply(ASSISTANCE_MESSAGE))
  );
}

export default registerAssistanceHandlers;
