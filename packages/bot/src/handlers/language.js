import { buildLanguageKeyboard } from '../keyboards/language.js';
import { buildPersistentKeyboard } from '../keyboards/persistent.js';
import { buttonPattern, t } from '../i18n/index.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { updateCachedUser } from '../middleware/userContext.js';
import { getChatSession, resolveChatLanguage, updateChatSession } from '../session/chatSession.js';
import apiClient from '../apiClient.js';
import { CALLBACK, DEFAULT_LANGUAGE, LANGUAGES_PATTERN } from '../utils/constants.js';
import { getLanguages } from '../utils/languages.js';
import { refreshCategoryLocation } from '../utils/categoryNavigation.js';
import { getLanguageOptionLabel } from '../data/staticTexts.js';
import { isRagConfigured } from '../ragClient.js';
import { getRagLanguageSetText, isRagLanguage, showRagPrompt } from './rag.js';

function profileIncomplete(user) {
  const profile = user?.profile;
  return !profile ||
    !profile.age ||
    !profile.gender ||
    !profile.religion ||
    profile.religion === 'Not provided';
}

export async function showLanguageMenu(ctx, { includeHome } = {}) {
  const langCode = resolveChatLanguage(ctx);
  const languages = await getLanguages({ force: true });
  if (languages.length === 0) {
    return ctx.reply(t(langCode, 'language.noneAvailable'));
  }

  const session = getChatSession(ctx.chat?.id);
  const isOnboarding = session?.onboardingLanguageSelection === true || profileIncomplete(ctx.state?.user);
  const showHome = includeHome ?? !isOnboarding;

  return ctx.reply(
    t(langCode, 'language.prompt'),
    buildLanguageKeyboard(languages, langCode, { includeHome: showHome })
  );
}

export function registerLanguageHandlers(bot, { onboardingLanguageSelected } = {}) {
  bot.hears(
    buttonPattern('buttons.language'),
    withFriendlyErrors(ctx => showLanguageMenu(ctx))
  );

  bot.action(
    CALLBACK.languageMenu,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      return showLanguageMenu(ctx);
    })
  );

  bot.action(
    LANGUAGES_PATTERN,
    withFriendlyErrors(async ctx => {
      const langCode = ctx.match[1] ?? DEFAULT_LANGUAGE;

      if (!ctx.state.telegramChatId) {
        await ctx.answerCbQuery(t(resolveChatLanguage(ctx), 'language.privateChatOnly'));
        return;
      }

      const languages = await getLanguages({ force: true });
      const language = languages.find(item => item.code === langCode);
      if (!language) {
        await ctx.answerCbQuery(
          t(resolveChatLanguage(ctx), 'language.chooseAvailable')
        );
        return;
      }
      const selectedLanguageName = getLanguageOptionLabel(langCode, language.code, language.name);

      const isOnboardingLanguageSelection =
        getChatSession(ctx.chat?.id)?.onboardingLanguageSelection === true ||
        profileIncomplete(ctx.state.user);
      const user = await apiClient.registerUser(ctx.state.telegramChatId, langCode);
      ctx.state.user = user;
      updateCachedUser(user);
      const ragActive = isRagConfigured() && isRagLanguage(langCode);
      updateChatSession(ctx.chat?.id, {
        language: langCode,
        browsingLanguageOverride: null,
        contentById: {},
        categoryId: null,
        topicName: null,
        contentPage: null,
        onboardingLanguageSelection: false,
        ragMode: ragActive,
        ragDomain: null,
        ...(ragActive ? { botFlow: null } : {}),
      });

      // The confirmation is shown in the language that was just chosen, which is what
      // makes the switch feel immediate.
      await ctx.answerCbQuery(t(langCode, 'language.setToast', { name: selectedLanguageName }));
      if (ragActive) {
        await ctx.reply(
          getRagLanguageSetText(langCode, selectedLanguageName),
          buildPersistentKeyboard(langCode)
        );
        return showRagPrompt(ctx);
      }
      if (isOnboardingLanguageSelection) {
        // The following welcome text is already in the selected language, so it
        // confirms the choice without repeating it in a separate message.
        return onboardingLanguageSelected?.(ctx);
      }
      await ctx.reply(
        t(langCode, 'language.changed', { name: selectedLanguageName }),
        buildPersistentKeyboard(langCode)
      );
      await refreshCategoryLocation(ctx, langCode, [], {
        showRoot: true,
        includeWelcome: false,
      });
    })
  );
}

export default registerLanguageHandlers;
