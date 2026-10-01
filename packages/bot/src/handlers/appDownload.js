import { Markup } from 'telegraf';
import config from '../config.js';
import { buttonPattern, t } from '../i18n/index.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { getChatSession, resolveChatLanguage } from '../session/chatSession.js';
import { APP_DOWNLOAD_PATTERN } from '../utils/constants.js';

export function showAppDownloadOptions(ctx, langOverride) {
  const langCode = langOverride ?? resolveChatLanguage(ctx);
  return ctx.reply(
    t(langCode, 'appDownload.prompt'),
    Markup.inlineKeyboard([[
      Markup.button.url(t(langCode, 'appDownload.appStore'), config.appStoreUrl),
      Markup.button.url(t(langCode, 'appDownload.playStore'), config.playStoreUrl),
    ]])
  );
}

export function registerAppDownloadHandler(bot) {
  bot.hears(buttonPattern('buttons.getApp'), withFriendlyErrors(ctx => showAppDownloadOptions(ctx)));
  bot.action(
    APP_DOWNLOAD_PATTERN,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      const callbackLanguage = ctx.match[1];
      const currentLanguage = resolveChatLanguage(ctx);
      const override = getChatSession(ctx.chat?.id)?.browsingLanguageOverride;
      const langCode = callbackLanguage === currentLanguage || callbackLanguage === override
        ? callbackLanguage
        : currentLanguage;
      return showAppDownloadOptions(ctx, langCode);
    })
  );
}

export default registerAppDownloadHandler;
