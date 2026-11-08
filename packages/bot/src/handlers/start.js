import { Input } from 'telegraf';
import { buildPersistentKeyboard } from '../keyboards/persistent.js';
import { WELCOME_IMAGE_PATH } from '../utils/constants.js';
import { t } from '../i18n/index.js';
import { replySafely } from '../middleware/errorHandler.js';
import { createLogger } from '../utils/logger.js';
import { profileComplete } from './profile.js';

import { resolveChatLanguage, updateChatSession } from '../session/chatSession.js';

const log = createLogger('start');

export function registerStartHandler(bot, { showLanguageMenu }) {
  bot.start(async ctx => {
    updateChatSession(ctx.chat?.id, {
      botFlow: null,
      profileDraft: null,
      profileFields: null,
      profileMode: null,
      navigationPath: [],
      currentCategoryId: null,
      categoryId: null,
      contentById: {},
      browsingLanguageOverride: null,
      onboardingLanguageSelection: false,
    });

    // Incomplete profiles choose a language before the first onboarding welcome.
    const langCode = resolveChatLanguage(ctx);
    const needsProfileSetup = !ctx.state.user || !profileComplete(ctx.state.user);
    const keyboard = buildPersistentKeyboard(langCode);
    const welcomeText = t(langCode, 'start.welcome');

    try {
      await ctx.replyWithPhoto(Input.fromLocalFile(WELCOME_IMAGE_PATH), {
        caption: welcomeText,
        ...keyboard,
      });
    } catch (error) {
      log.warn({ err: error }, 'Could not send the welcome image');
      await replySafely(ctx, welcomeText, keyboard);
    }

    if (needsProfileSetup) {
      updateChatSession(ctx.chat?.id, { onboardingLanguageSelection: true });
      try {
        await showLanguageMenu(ctx, { includeHome: false });
      } catch (error) {
        log.error({ err: error }, 'Could not show the onboarding language menu');
        await replySafely(ctx, t(langCode, 'language.noneAvailable'));
      }
      return;
    }

    // Existing users can change their stored language without repeating onboarding.
    try {
      await showLanguageMenu(ctx);
    } catch (error) {
      log.error({ err: error }, 'Could not show the language menu');
      await replySafely(ctx, t(langCode, 'start.languageListUnavailable'));
    }
  });
}

export default registerStartHandler;
