import { Markup } from 'telegraf';
import config from '../config.js';
import { buttonPattern } from '../i18n/index.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { getChatSession, resolveChatLanguage } from '../session/chatSession.js';
import { APP_DOWNLOAD_PATTERN } from '../utils/constants.js';
import { getAppDownloadText } from '../data/staticTexts.js';

export async function showAppDownloadOptions(ctx, langOverride, genderOverride) {
  const langCode = langOverride ?? resolveChatLanguage(ctx);
  const gender = genderOverride ?? ctx.state.user?.profile?.gender;
  const audienceGender = gender === 'male' || gender === 'female' ? gender : 'generic';
  const copy = getAppDownloadText(langCode, audienceGender);
  const appStoreUrl = gender === 'male'
    ? config.maleAppStoreUrl
    : gender === 'female'
      ? config.femaleAppStoreUrl
      : config.appStoreUrl;
  const playStoreUrl = gender === 'male'
    ? config.malePlayStoreUrl
    : gender === 'female'
      ? config.femalePlayStoreUrl
      : config.playStoreUrl;
  return ctx.reply(
    copy.prompt,
    Markup.inlineKeyboard([[
      Markup.button.url(copy.appStoreLabel, appStoreUrl),
      Markup.button.url(copy.playStoreLabel, playStoreUrl),
    ]])
  );
}

export function registerAppDownloadHandler(bot) {
  bot.hears(buttonPattern('buttons.getApp'), withFriendlyErrors(ctx => showAppDownloadOptions(ctx)));
  bot.action(
    APP_DOWNLOAD_PATTERN,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      const callbackGender = ctx.match[1];
      const callbackLanguage = ctx.match[2];
      const currentLanguage = resolveChatLanguage(ctx);
      const override = getChatSession(ctx.chat?.id)?.browsingLanguageOverride;
      const langCode = callbackLanguage === currentLanguage || callbackLanguage === override
        ? callbackLanguage
        : currentLanguage;
      return showAppDownloadOptions(ctx, langCode, callbackGender);
    })
  );
}

export default registerAppDownloadHandler;
