import { Markup } from 'telegraf';
import apiClient from '../apiClient.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { getChatSession, resolveChatLanguage, updateChatSession } from '../session/chatSession.js';
import { BUTTON } from '../utils/constants.js';

const ACCEPT_QUESTION = 'question_disclaimer_accept';
const CANCEL_QUESTION = 'question_disclaimer_cancel';
const QUESTION_MAX_LENGTH = 5_000;

function sessionOf(ctx) {
  return getChatSession(ctx.chat?.id) ?? {};
}

function disclaimerKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('I understand — continue', ACCEPT_QUESTION)],
    [Markup.button.callback('Cancel', CANCEL_QUESTION)],
  ]);
}

export function registerQuestionHandlers(bot, { healthDisclaimer }) {
  bot.hears(
    BUTTON.question,
    withFriendlyErrors(ctx => {
      if (!ctx.state.telegramChatId) {
        return ctx.reply('Please send your question in a private chat with TenaLink.');
      }
      return ctx.reply(healthDisclaimer, disclaimerKeyboard());
    })
  );

  bot.action(
    ACCEPT_QUESTION,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      if (!ctx.state.telegramChatId) {
        return ctx.reply('Please send your question in a private chat with TenaLink.');
      }
      updateChatSession(ctx.chat.id, { botFlow: 'question' });
      return ctx.reply('Please type your question. Telegram allows up to 4,096 characters per message.');
    })
  );

  bot.action(
    CANCEL_QUESTION,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      updateChatSession(ctx.chat?.id, { botFlow: null });
      return ctx.reply('Question submission cancelled.');
    })
  );

  bot.command('cancel', async ctx => {
    updateChatSession(ctx.chat?.id, { botFlow: null, profileDraft: null });
    return ctx.reply('The current request has been cancelled.');
  });

  bot.on(
    'text',
    withFriendlyErrors(async (ctx, next) => {
      if (sessionOf(ctx).botFlow !== 'question') return next();
      if (!ctx.state.telegramChatId) {
        updateChatSession(ctx.chat?.id, { botFlow: null });
        return ctx.reply('Please send your question in a private chat with TenaLink.');
      }

      const body = ctx.message.text.trim();
      if (!body) return ctx.reply('Please type a question, or use /cancel to stop.');
      if (body.length > QUESTION_MAX_LENGTH) {
        return ctx.reply('Your question is too long. Please keep it under 5,000 characters.');
      }

      await apiClient.createQuestion({
        telegramChatId: ctx.state.telegramChatId,
        langCode: resolveChatLanguage(ctx),
        body,
      });
      updateChatSession(ctx.chat.id, { botFlow: null });
      return ctx.reply("Your question has been submitted. We'll respond as soon as we can. 🙏");
    })
  );
}

export default registerQuestionHandlers;
