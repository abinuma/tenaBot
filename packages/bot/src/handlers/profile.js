import { Markup } from 'telegraf';
import apiClient from '../apiClient.js';
import { buttonPattern, t } from '../i18n/index.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { updateCachedUser, forgetCachedUser } from '../middleware/userContext.js';
import { getChatSession, resolveChatLanguage, updateChatSession } from '../session/chatSession.js';
import config from '../config.js';

const CANCEL_PROFILE = 'profile_cancel';
const PROFILE_FIELDS = ['age', 'gender', 'religion'];
const MAX_PROFILE_FIELD_LENGTH = 100;

function sessionOf(ctx) {
  return getChatSession(ctx.chat?.id) ?? {};
}

function cancelKeyboard(langCode) {
  return Markup.inlineKeyboard([[Markup.button.callback(t(langCode, 'buttons.cancel'), CANCEL_PROFILE)]]);
}

function profileOf(ctx) {
  return ctx.state.user?.profile ?? {};
}

function nextField(ctx) {
  const { profileDraft = {}, profileFields = PROFILE_FIELDS } = sessionOf(ctx);
  return profileFields.find(field => profileDraft[field] === undefined);
}

function askField(ctx) {
  const langCode = resolveChatLanguage(ctx);
  const field = nextField(ctx);
  if (!field) return saveProfile(ctx);
  updateChatSession(ctx.chat.id, { botFlow: `profile-${field}` });
  return ctx.reply(t(langCode, `profile.${field}Prompt`), cancelKeyboard(langCode));
}

async function saveProfile(ctx) {
  const langCode = resolveChatLanguage(ctx);
  const { profileDraft = {} } = sessionOf(ctx);
  if (!ctx.state.telegramChatId) {
    updateChatSession(ctx.chat.id, { botFlow: null, profileDraft: null });
    return ctx.reply(t(langCode, 'profile.privateChatOnly'));
  }

  const user = await apiClient.updateUserProfile(ctx.state.telegramChatId, profileDraft);
  ctx.state.user = user;
  updateCachedUser(user);
  updateChatSession(ctx.chat.id, { botFlow: null, profileDraft: null });
  await ctx.reply(t(langCode, 'profile.updated'));
  return ctx.reply(t(langCode, 'profile.summary', { age: user.profile?.age ?? '—', gender: user.profile?.gender ?? '—', religion: user.profile?.religion ?? '—' }));
}

function startProfile(ctx, { missingOnly = false } = {}) {
  const langCode = resolveChatLanguage(ctx);
  const current = profileOf(ctx);
  if (!missingOnly) {
    updateChatSession(ctx.chat.id, { botFlow: null, profileDraft: {}, profileFields: [] });
    return ctx.reply(t(langCode, 'profile.current', { age: current.age ?? '—', gender: current.gender ?? '—', religion: current.religion ?? '—' })).then(() => startProfileEdit(ctx));
  }
  const fields = PROFILE_FIELDS.filter(field => current[field] == null);
  if (!fields.length) return null;
  updateChatSession(ctx.chat.id, { profileDraft: {}, profileFields: fields });
  return ctx.reply(t(langCode, 'profile.setupIntro')).then(() => askField(ctx));
}

function startProfileEdit(ctx) {
  const langCode = resolveChatLanguage(ctx);
  updateChatSession(ctx.chat.id, { botFlow: null, profileDraft: {}, profileFields: ['edit'] });
  return ctx.reply(t(langCode, 'profile.editPrompt'), cancelKeyboard(langCode));
}

export function profileComplete(user) {
  return PROFILE_FIELDS.every(field => user?.profile?.[field] !== null && user?.profile?.[field] !== undefined && user?.profile?.[field] !== '');
}

export function startProfileSetup(ctx) {
  return startProfile(ctx, { missingOnly: true });
}

export function registerProfileHandlers(bot) {
  if (config.enableDevUserReset) {
    bot.hears(
      buttonPattern('buttons.devReset'),
      withFriendlyErrors(async ctx => {
        if (!ctx.state.telegramChatId) return ctx.reply(t(resolveChatLanguage(ctx), 'profile.privateChatOnly'));
        const langCode = resolveChatLanguage(ctx);
        await apiClient.resetUserProfile(ctx.state.telegramChatId);
        forgetCachedUser(ctx.state.telegramChatId);
        const user = await apiClient.getUser(ctx.state.telegramChatId);
        ctx.state.user = user;
        updateCachedUser(user);
        updateChatSession(ctx.chat?.id, { botFlow: null, profileDraft: null, profileFields: null });
        await ctx.reply(t(langCode, 'profile.reset'));
        return startProfileSetup(ctx);
      })
    );
  }

  bot.hears(
    buttonPattern('buttons.profile'),
    withFriendlyErrors(ctx => {
      if (!ctx.state.telegramChatId) {
        return ctx.reply(t(resolveChatLanguage(ctx), 'profile.privateChatOnly'));
      }
      return startProfile(ctx) ?? ctx.reply(t(resolveChatLanguage(ctx), 'profile.unavailable'));
    })
  );

  bot.action(
    CANCEL_PROFILE,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      updateChatSession(ctx.chat?.id, { botFlow: null, profileDraft: null });
      return ctx.reply(t(resolveChatLanguage(ctx), 'profile.cancelled'));
    })
  );

  bot.on(
    'text',
    withFriendlyErrors(async (ctx, next) => {
      const { botFlow, profileDraft = {} } = sessionOf(ctx);
      if (botFlow === 'profile-edit') {
        const selected = ctx.message.text.split(/[\s,]+/).map(value => value.trim().toLowerCase());
        const fieldMap = { age: 'age', gender: 'gender', religion: 'religion' };
        const fields = selected.map(value => fieldMap[value]).filter(Boolean);
        if (!fields.length) return ctx.reply(t(resolveChatLanguage(ctx), 'profile.editInvalid'));
        updateChatSession(ctx.chat.id, { profileDraft: {}, profileFields: fields });
        return askField(ctx);
      }
      if (!PROFILE_FIELDS.some(field => botFlow === `profile-${field}`)) return next();
      const langCode = resolveChatLanguage(ctx);

      const value = ctx.message.text.trim();
      const field = botFlow.slice('profile-'.length);
      const age = field === 'age' ? Number(value) : null;
      if (!value || (field === 'age' ? !Number.isInteger(age) || age < 1 || age > 120 : value.length > MAX_PROFILE_FIELD_LENGTH)) {
        return ctx.reply(t(langCode, `profile.${field}Invalid`));
      }

      updateChatSession(ctx.chat.id, { profileDraft: { ...profileDraft, [field]: field === 'age' ? age : value } });
      return askField(ctx);
    })
  );
}

export default registerProfileHandlers;
