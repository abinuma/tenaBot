import { Markup } from 'telegraf';
import apiClient from '../apiClient.js';
import { buttonPattern, t } from '../i18n/index.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { getChatSession, resolveChatLanguage, updateChatSession } from '../session/chatSession.js';
import { formatRequestCancelledMessage } from '../utils/messageFormatter.js';
import { QUESTION_SUBMISSION_PATTERN } from '../utils/constants.js';
import { profileComplete, startProfileSetup } from './profile.js';

const ACCEPT_QUESTION = 'question_disclaimer_accept';
const CANCEL_QUESTION = 'question_disclaimer_cancel';
const CANCEL_TOPIC_QUESTION = 'question_idea_cancel';
const QUESTION_MAX_LENGTH = 4_096;

function sessionOf(ctx) {
  return getChatSession(ctx.chat?.id) ?? {};
}

function disclaimerKeyboard(langCode) {
  return Markup.inlineKeyboard([
    [Markup.button.callback(t(langCode, 'buttons.accept'), ACCEPT_QUESTION)],
    [Markup.button.callback(t(langCode, 'buttons.cancel'), CANCEL_QUESTION)],
  ]);
}

function topicQuestionKeyboard(langCode) {
  return Markup.inlineKeyboard([
    [Markup.button.callback(t(langCode, 'buttons.cancel'), CANCEL_TOPIC_QUESTION)],
  ]);
}

export async function startQuestionIdeaFlow(ctx, actionCategory, langCode = resolveChatLanguage(ctx)) {
  if (!ctx.state.telegramChatId) {
    return ctx.reply(t(langCode, 'question.privateChatOnly'));
  }
  if (!profileComplete(ctx.state.user)) {
    return startProfileSetup(ctx);
  }

  const session = sessionOf(ctx);
  const topicName = session.topicNames?.[langCode]?.[actionCategory.parentCategoryId]
    ?? session.topicNames?.[langCode]?.[actionCategory.id]
    ?? actionCategory.name;
  let confirmation = actionCategory.submissionConfirmation ?? null;
  if (actionCategory.showQuestionSubmission) {
    try {
      const settings = await apiClient.getQuestionSubmissionSettings(langCode);
      confirmation = settings.confirmationMessage;
    } catch {
      confirmation = null;
    }
  }
  updateChatSession(ctx.chat.id, {
    botFlow: 'topicQuestionIdea',
    topicQuestionCategoryId: actionCategory.id,
    topicQuestionName: topicName,
    topicQuestionConfirmation: confirmation,
  });
  return ctx.reply(t(langCode, 'question.ideaPrompt'), topicQuestionKeyboard(langCode));
}

export function registerQuestionHandlers(bot, { healthDisclaimer }) {
  bot.action(
    QUESTION_SUBMISSION_PATTERN,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      const [categoryId, callbackLanguage] = ctx.match.slice(1);
      const langCode = resolveChatLanguage(ctx, callbackLanguage);
      const categories = await apiClient.listCategories(langCode, ctx.state.telegramChatId);
      const category = categories.find(item => item.id === categoryId);
      if (!category?.showQuestionSubmission) {
        return ctx.reply(t(langCode, 'question.ideaUnavailable'));
      }
      return startQuestionIdeaFlow(ctx, category, langCode);
    })
  );

  bot.hears(
    buttonPattern('buttons.question'),
    withFriendlyErrors(ctx => {
      const langCode = resolveChatLanguage(ctx);
      if (!ctx.state.telegramChatId) {
        return ctx.reply(t(langCode, 'question.privateChatOnly'));
      }
      // The disclaimer is deployment configuration (HEALTH_DISCLAIMER), not catalog text.
      return ctx.reply(healthDisclaimer, disclaimerKeyboard(langCode));
    })
  );

  bot.action(
    ACCEPT_QUESTION,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      const langCode = resolveChatLanguage(ctx);
      if (!ctx.state.telegramChatId) {
        return ctx.reply(t(langCode, 'question.privateChatOnly'));
      }
      updateChatSession(ctx.chat.id, { botFlow: 'question' });
      return ctx.reply(t(langCode, 'question.prompt'));
    })
  );

  bot.action(
    CANCEL_QUESTION,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      updateChatSession(ctx.chat?.id, { botFlow: null });
      return ctx.reply(t(resolveChatLanguage(ctx), 'question.cancelled'));
    })
  );

  bot.action(
    CANCEL_TOPIC_QUESTION,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      updateChatSession(ctx.chat?.id, {
        botFlow: null,
        topicQuestionCategoryId: null,
        topicQuestionName: null,
        topicQuestionConfirmation: null,
      });
      return ctx.reply(t(resolveChatLanguage(ctx), 'question.cancelled'));
    })
  );

  bot.command('cancel', async ctx => {
    const flow = sessionOf(ctx).botFlow;
    updateChatSession(ctx.chat?.id, {
      botFlow: null,
      profileDraft: null,
      topicQuestionCategoryId: null,
      topicQuestionName: null,
      topicQuestionConfirmation: null,
    });
    return ctx.reply(formatRequestCancelledMessage(resolveChatLanguage(ctx), flow));
  });

  bot.on(
    'text',
    withFriendlyErrors(async (ctx, next) => {
      const session = sessionOf(ctx);
      const flow = session.botFlow;
      if (flow !== 'question' && flow !== 'topicQuestionIdea') return next();
      const langCode = resolveChatLanguage(ctx);

      if (!ctx.state.telegramChatId) {
        updateChatSession(ctx.chat?.id, { botFlow: null });
        return ctx.reply(t(langCode, 'question.privateChatOnly'));
      }
      if (!profileComplete(ctx.state.user)) {
        updateChatSession(ctx.chat?.id, { botFlow: null });
        return startProfileSetup(ctx);
      }

      const body = ctx.message.text.trim();
      if (!body) return ctx.reply(t(langCode, 'question.empty'));
      if (body.length > QUESTION_MAX_LENGTH) {
        return ctx.reply(t(langCode, 'question.tooLong'));
      }

      await apiClient.createQuestion({
        telegramChatId: ctx.state.telegramChatId,
        langCode,
        body,
        ...(flow === 'topicQuestionIdea' ? { categoryId: session.topicQuestionCategoryId } : {}),
      });
      const topicName = session.topicQuestionName;
      const confirmation = session.topicQuestionConfirmation?.trim();
      updateChatSession(ctx.chat.id, {
        botFlow: null,
        topicQuestionCategoryId: null,
        topicQuestionName: null,
        topicQuestionConfirmation: null,
      });
      return ctx.reply(flow === 'topicQuestionIdea'
        ? confirmation ?? t(langCode, 'question.ideaSubmitted', { topic: topicName })
        : t(langCode, 'question.submitted'));
    })
  );
}

export default registerQuestionHandlers;
