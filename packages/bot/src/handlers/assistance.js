import config from '../config.js';
import { buttonPattern, t } from '../i18n/index.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { resolveChatLanguage } from '../session/chatSession.js';

export function registerAssistanceHandlers(bot) {
  // The disclaimer itself is deployment configuration (HEALTH_DISCLAIMER); only the
  // surrounding text and the button reference it names are translated.
  const buildMessage = langCode =>
    [
      t(langCode, 'assistance.title'),
      '',
      config.healthDisclaimer,
      '',
      t(langCode, 'assistance.nonUrgent', { question: t(langCode, 'buttons.question') }),
    ].join('\n');

  bot.command(
    'help',
    withFriendlyErrors(ctx => ctx.reply(buildMessage(resolveChatLanguage(ctx))))
  );

  bot.hears(
    buttonPattern('buttons.assistance'),
    withFriendlyErrors(ctx => ctx.reply(buildMessage(resolveChatLanguage(ctx))))
  );
}

export default registerAssistanceHandlers;
