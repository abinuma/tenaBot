import { Markup } from 'telegraf';
import config from '../config.js';
import { buttonPattern, t } from '../i18n/index.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { resolveChatLanguage } from '../session/chatSession.js';

export function registerAppDownloadHandler(bot) {
  bot.hears(
    buttonPattern('buttons.getApp'),
    withFriendlyErrors(ctx => {
      const langCode = resolveChatLanguage(ctx);
      return ctx.reply(
        t(langCode, 'appDownload.prompt'),
        Markup.inlineKeyboard([[
          Markup.button.url(t(langCode, 'appDownload.appStore'), config.appStoreUrl),
          Markup.button.url(t(langCode, 'appDownload.playStore'), config.playStoreUrl),
        ]])
      );
    })
  );
}

export default registerAppDownloadHandler;
