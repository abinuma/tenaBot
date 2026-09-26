import { Markup } from 'telegraf';
import apiClient from '../apiClient.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { updateCachedUser } from '../middleware/userContext.js';
import { getChatSession, updateChatSession } from '../session/chatSession.js';
import { BUTTON } from '../utils/constants.js';

const SKIP_GENDER = 'profile_skip_gender';
const SKIP_AUDIENCE = 'profile_skip_audience';
const CANCEL_PROFILE = 'profile_cancel';
const MAX_PROFILE_FIELD_LENGTH = 100;

function sessionOf(ctx) {
  return getChatSession(ctx.chat?.id) ?? {};
}

function skipKeyboard(callbackData) {
  return Markup.inlineKeyboard([
    [Markup.button.callback('Skip', callbackData)],
    [Markup.button.callback('Cancel', CANCEL_PROFILE)],
  ]);
}

function profilePrompt(ctx) {
  updateChatSession(ctx.chat.id, { botFlow: 'profile-gender', profileDraft: {} });
  return ctx.reply(
    'Updating your profile is optional. You may enter your gender, or skip this field. Use /cancel at any time.',
    skipKeyboard(SKIP_GENDER)
  );
}

async function askAudience(ctx) {
  updateChatSession(ctx.chat.id, { botFlow: 'profile-audience' });
  return ctx.reply(
    'Who is the health information usually for? You may enter an answer or skip.',
    skipKeyboard(SKIP_AUDIENCE)
  );
}

async function saveProfile(ctx) {
  const { profileDraft = {} } = sessionOf(ctx);
  if (Object.keys(profileDraft).length === 0) {
    updateChatSession(ctx.chat.id, { botFlow: null, profileDraft: null });
    return ctx.reply('No profile changes made.');
  }
  if (!ctx.state.telegramChatId) {
    updateChatSession(ctx.chat.id, { botFlow: null, profileDraft: null });
    return ctx.reply('Please update your profile in a private chat with TenaLink.');
  }

  const user = await apiClient.updateUserProfile(ctx.state.telegramChatId, profileDraft);
  ctx.state.user = user;
  updateCachedUser(user);
  updateChatSession(ctx.chat.id, { botFlow: null, profileDraft: null });
  return ctx.reply('Your profile has been updated. Thank you. 🙏');
}

export function registerProfileHandlers(bot) {
  bot.hears(
    BUTTON.profile,
    withFriendlyErrors(ctx => {
      if (!ctx.state.telegramChatId) {
        return ctx.reply('Please update your profile in a private chat with TenaLink.');
      }
      return profilePrompt(ctx);
    })
  );

  bot.action(
    SKIP_GENDER,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      return askAudience(ctx);
    })
  );

  bot.action(
    SKIP_AUDIENCE,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      return saveProfile(ctx);
    })
  );

  bot.action(
    CANCEL_PROFILE,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      updateChatSession(ctx.chat?.id, { botFlow: null, profileDraft: null });
      return ctx.reply('Profile update cancelled.');
    })
  );

  bot.on(
    'text',
    withFriendlyErrors(async (ctx, next) => {
      const { botFlow, profileDraft = {} } = sessionOf(ctx);
      if (!['profile-gender', 'profile-audience'].includes(botFlow)) return next();

      const value = ctx.message.text.trim();
      if (/^skip$/i.test(value)) {
        return botFlow === 'profile-gender' ? askAudience(ctx) : saveProfile(ctx);
      }
      if (!value || value.length > MAX_PROFILE_FIELD_LENGTH) {
        return ctx.reply('Please enter up to 100 characters, or choose Skip.');
      }

      if (botFlow === 'profile-gender') {
        updateChatSession(ctx.chat.id, {
          profileDraft: { ...profileDraft, gender: value },
        });
        return askAudience(ctx);
      }

      updateChatSession(ctx.chat.id, {
        profileDraft: { ...profileDraft, audience: value },
      });
      return saveProfile(ctx);
    })
  );
}

export default registerProfileHandlers;
