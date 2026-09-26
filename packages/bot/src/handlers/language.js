import { Markup } from 'telegraf';
import apiClient from '../apiClient.js';
import { updateCachedUser } from '../middleware/userContext.js';

export async function showLanguageMenu(ctx, sendMessage = true) {
  const languages = await apiClient.listLanguages();
  const keyboard = Markup.inlineKeyboard(
    languages.map(language => [
      Markup.button.callback(language.name, `set_lang_${language.code}`),
    ])
  );

  if (sendMessage) {
    return ctx.reply(
      'Please select your language:\nእባክዎ ቋንቋዎን ይምረጡ፡',
      keyboard
    );
  }
  return keyboard;
}

export function registerLanguageHandlers(bot, { persistentKeyboard }) {
  bot.hears('🌐 Language / ቋንቋ', ctx => showLanguageMenu(ctx));

  bot.action('lang_menu', async ctx => {
    await ctx.answerCbQuery();
    return showLanguageMenu(ctx);
  });

  bot.action(/^set_lang_([a-z]{2,3})$/, async ctx => {
    const langCode = ctx.match[1];
    const languages = await apiClient.listLanguages();
    const language = languages.find(item => item.code === langCode);
    if (!language || !ctx.state.telegramChatId) {
      await ctx.answerCbQuery('Please choose an available language.');
      return;
    }

    const user = await apiClient.registerUser(ctx.state.telegramChatId, langCode);
    ctx.state.user = user;
    updateCachedUser(user);
    await ctx.answerCbQuery(`Language set to ${language.name}`);
    await ctx.reply(
      `Language changed to ${language.name}.\n\nWelcome to TenaLink Health Education Bot.`,
      persistentKeyboard
    );
  });
}

export default registerLanguageHandlers;
