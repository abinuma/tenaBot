import { buildLanguageKeyboard } from '../keyboards/language.js';
import persistentKeyboard from '../keyboards/persistent.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { updateCachedUser } from '../middleware/userContext.js';
import { updateChatSession } from '../session/chatSession.js';
import apiClient from '../apiClient.js';
import { BUTTON, CALLBACK, DEFAULT_LANGUAGE, LANGUAGES_PATTERN } from '../utils/constants.js';
import { getLanguages } from '../utils/languages.js';

const LANGUAGE_PROMPT = 'Please select your language:\nእባክዎ ቋንቋዎን ይምረጡ፡';

export async function showLanguageMenu(ctx) {
  const languages = await getLanguages();
  if (languages.length === 0) {
    return ctx.reply('No languages are available right now. Please try again later. 🙏');
  }

  return ctx.reply(LANGUAGE_PROMPT, buildLanguageKeyboard(languages));
}

export function registerLanguageHandlers(bot) {
  bot.hears(
    BUTTON.language,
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
        await ctx.answerCbQuery('Language can only be changed in a private chat.');
        return;
      }

      const languages = await getLanguages();
      const language = languages.find(item => item.code === langCode);
      if (!language) {
        await ctx.answerCbQuery('Please choose an available language.');
        return;
      }

      const user = await apiClient.registerUser(ctx.state.telegramChatId, langCode);
      ctx.state.user = user;
      updateCachedUser(user);
      updateChatSession(ctx.chat?.id, { language: langCode });

      await ctx.answerCbQuery(`Language set to ${language.name}`);
      await ctx.reply(
        `Language changed to ${language.name}.\n\nWelcome to TenaLink Health Education Bot.`,
        persistentKeyboard
      );
    })
  );
}

export default registerLanguageHandlers;
