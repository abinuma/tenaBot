import { Input, Markup } from 'telegraf';
import apiClient from '../apiClient.js';
import { buttonPattern, t } from '../i18n/index.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { forgetCachedUser, updateCachedUser } from '../middleware/userContext.js';
import { getChatSession, resolveChatLanguage, updateChatSession } from '../session/chatSession.js';
import config from '../config.js';
import { refreshCategoryLocation } from '../utils/categoryNavigation.js';
import { showTopicList } from './content.js';
import { getLanguageName } from '../utils/languages.js';
import { DEFAULT_LANGUAGE, WELCOME_IMAGE_PATH } from '../utils/constants.js';
import { buildPersistentKeyboard } from '../keyboards/persistent.js';

const CANCEL_PROFILE = 'profile_cancel';
const PROFILE_FIELDS = ['age', 'gender', 'religion'];
const GENDER_CHOICES = Object.freeze([
  ['male', 'profile.options.gender.male'],
  ['female', 'profile.options.gender.female'],
]);
const OPTION_TYPE_BY_FIELD = Object.freeze({ age: 'age-groups', religion: 'religions' });

function sessionOf(ctx) {
  return getChatSession(ctx.chat?.id) ?? {};
}

function profileOf(ctx) {
  return ctx.state.user?.profile ?? {};
}

function isFieldComplete(field, value) {
  if (value === null || value === undefined || value === '') return false;
  return !(field === 'religion' && value === 'Not provided');
}

async function localizedValue(langCode, field, value) {
  if (!isFieldComplete(field, value)) return '—';
  if (field === 'gender') {
    const choice = GENDER_CHOICES.find(([code]) => code === value);
    return choice ? t(langCode, choice[1]) : String(value);
  }
  const options = await apiClient.listProfileOptions(OPTION_TYPE_BY_FIELD[field], langCode);
  return options.find(option => option.code === value)?.label ?? String(value);
}

async function profileSummary(langCode, profile, selectedLanguageCode = langCode) {
  const [age, gender, religion, language] = await Promise.all([
    localizedValue(langCode, 'age', profile.age),
    localizedValue(langCode, 'gender', profile.gender),
    localizedValue(langCode, 'religion', profile.religion),
    getLanguageName(selectedLanguageCode),
  ]);
  return t(langCode, 'profile.summary', {
    age,
    gender,
    religion,
    language,
  });
}

function choiceKeyboard(langCode, field, options) {
  const choices = (field === 'gender'
    ? GENDER_CHOICES.map(([code, key]) => ({ code, label: t(langCode, key) }))
    : options
  ).map(({ code, label }) => Markup.button.callback(label, `profile_choice_${field}_${code}`));
  const rows = [];
  for (let index = 0; index < choices.length; index += 2) {
    rows.push(choices.slice(index, index + 2));
  }
  rows.push([Markup.button.callback(t(langCode, 'buttons.cancel'), CANCEL_PROFILE)]);
  return Markup.inlineKeyboard(rows);
}

function editFieldKeyboard(langCode) {
  const rows = PROFILE_FIELDS.map(field => [
    Markup.button.callback(t(langCode, `profile.fields.${field}`), `profile_edit_${field}`),
  ]);
  rows.push([Markup.button.callback(t(langCode, 'buttons.cancel'), CANCEL_PROFILE)]);
  return Markup.inlineKeyboard(rows);
}

function nextField(ctx) {
  const { profileDraft = {}, profileFields = PROFILE_FIELDS } = sessionOf(ctx);
  return profileFields.find(field => profileDraft[field] === undefined);
}

async function askField(ctx) {
  const langCode = resolveChatLanguage(ctx);
  const field = nextField(ctx);
  if (!field) return saveProfile(ctx);
  updateChatSession(ctx.chat.id, { botFlow: `profile-${field}` });
  const options = OPTION_TYPE_BY_FIELD[field]
    ? await apiClient.listProfileOptions(OPTION_TYPE_BY_FIELD[field], langCode)
    : [];
  if (OPTION_TYPE_BY_FIELD[field] && options.length === 0) {
    return ctx.reply(t(langCode, 'profile.optionsUnavailable'), choiceKeyboard(langCode, field, []));
  }
  return ctx.reply(t(langCode, `profile.${field}Prompt`), choiceKeyboard(langCode, field, options));
}

async function saveProfile(ctx) {
  const langCode = resolveChatLanguage(ctx);
  const { profileDraft = {}, profileMode } = sessionOf(ctx);
  if (!ctx.state.telegramChatId) {
    updateChatSession(ctx.chat.id, { botFlow: null, profileDraft: null, profileMode: null });
    return ctx.reply(t(langCode, 'profile.privateChatOnly'));
  }

  const user = await apiClient.updateUserProfile(ctx.state.telegramChatId, profileDraft);
  ctx.state.user = user;
  updateCachedUser(user);
  updateChatSession(ctx.chat.id, {
    botFlow: null,
    profileDraft: null,
    profileFields: null,
    profileMode: null,
  });
  const confirmKey = profileMode === 'setup' ? 'profile.saved' : 'profile.updated';
  await ctx.reply(t(langCode, confirmKey));
  if (profileMode === 'edit') {
    await ctx.reply(t(langCode, 'profile.editPrompt'), editFieldKeyboard(langCode));
    await refreshCategoryLocation(ctx, user.langCode ?? langCode, undefined, {
      showRoot: true,
      includeWelcome: false,
    });
    return;
  }
  await ctx.reply(await profileSummary(langCode, user.profile, user.langCode));
  if (profileMode === 'setup') {
    return showTopicList(ctx, user.langCode ?? langCode, { includeWelcome: false });
  }
  await refreshCategoryLocation(ctx, user.langCode ?? langCode, undefined, {
    showRoot: true,
    includeWelcome: false,
  });
}

async function startProfile(ctx, { missingOnly = false, editing = false } = {}) {
  const langCode = resolveChatLanguage(ctx);
  const current = profileOf(ctx);
  if (!missingOnly) {
    const complete = profileComplete(ctx.state.user);
    updateChatSession(ctx.chat.id, {
      botFlow: null,
      profileDraft: {},
      profileFields: [],
      profileMode: editing || !complete ? 'edit' : null,
    });
    if (editing || !complete) {
      await ctx.reply(await profileSummary(langCode, current, ctx.state.user?.langCode));
      return ctx.reply(t(langCode, 'profile.editPrompt'), editFieldKeyboard(langCode));
    }
    return ctx.reply(await profileSummary(langCode, current, ctx.state.user?.langCode));
  }

  const fields = PROFILE_FIELDS.filter(field => !isFieldComplete(field, current[field]));
  if (!fields.length) return null;
  updateChatSession(ctx.chat.id, {
    botFlow: null,
    profileDraft: {},
    profileFields: fields,
    profileMode: 'setup',
  });
  return askField(ctx);
}

async function startProfileEditField(ctx, field) {
  updateChatSession(ctx.chat.id, {
    botFlow: null,
    profileDraft: {},
    profileFields: [field],
    profileMode: 'edit',
  });
  return askField(ctx);
}

export function profileComplete(user) {
  return PROFILE_FIELDS.every(field => isFieldComplete(field, user?.profile?.[field]));
}

export function startProfileSetup(ctx) {
  return startProfile(ctx, { missingOnly: true });
}

export function registerProfileHandlers(bot) {
  bot.hears(
    buttonPattern('buttons.profile'),
    withFriendlyErrors(ctx => {
      if (!ctx.state.telegramChatId) {
        return ctx.reply(t(resolveChatLanguage(ctx), 'profile.privateChatOnly'));
      }
      if (!profileComplete(ctx.state.user)) return startProfile(ctx, { missingOnly: true });
      return startProfile(ctx, { editing: true }) ?? ctx.reply(t(resolveChatLanguage(ctx), 'profile.unavailable'));
    })
  );

  bot.action(
    new RegExp(`^profile_edit_(${PROFILE_FIELDS.join('|')})$`),
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      return startProfileEditField(ctx, ctx.match[1]);
    })
  );

  bot.action(
    /^profile_choice_(age|gender|religion)_([a-z0-9_]+)$/,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      const [, field, value] = ctx.match;
      const validChoice = field === 'gender'
        ? GENDER_CHOICES.some(([code]) => code === value)
        : (await apiClient.listProfileOptions(OPTION_TYPE_BY_FIELD[field], resolveChatLanguage(ctx)))
          .some(option => option.code === value);
      if (!validChoice || sessionOf(ctx).botFlow !== `profile-${field}`) return;

      const { profileDraft = {} } = sessionOf(ctx);
      updateChatSession(ctx.chat.id, {
        profileDraft: { ...profileDraft, [field]: value },
      });
      return askField(ctx);
    })
  );

  bot.action(
    CANCEL_PROFILE,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      updateChatSession(ctx.chat?.id, {
        botFlow: null,
        profileDraft: null,
        profileFields: null,
        profileMode: null,
      });
      return ctx.reply(t(resolveChatLanguage(ctx), 'profile.cancelled'));
    })
  );
}

export function registerDevResetHandler(bot, { showLanguageMenu } = {}) {
  if (!config.enableDevUserReset) return;
  bot.hears(
    buttonPattern('buttons.devReset'),
    withFriendlyErrors(async ctx => {
      if (!ctx.state.telegramChatId) {
        return ctx.reply(t(resolveChatLanguage(ctx), 'profile.privateChatOnly'));
      }
      await apiClient.resetUserProfile(ctx.state.telegramChatId);
      forgetCachedUser(ctx.state.telegramChatId);
      ctx.state.user = undefined;
      updateChatSession(ctx.chat.id, {
        language: DEFAULT_LANGUAGE,
        botFlow: null,
        profileDraft: null,
        profileFields: null,
        profileMode: null,
        navigationPath: [],
        currentCategoryId: null,
        categoryId: null,
        contentById: {},
        browsingLanguageOverride: null,
        onboardingLanguageSelection: true,
      });
      const langCode = DEFAULT_LANGUAGE;
      await ctx.reply(t(langCode, 'profile.reset'));
      const welcomeText = t(langCode, 'start.welcome');
      try {
        await ctx.replyWithPhoto(Input.fromLocalFile(WELCOME_IMAGE_PATH), {
          caption: welcomeText,
          ...buildPersistentKeyboard(langCode),
        });
      } catch {
        await ctx.reply(welcomeText, buildPersistentKeyboard(langCode));
      }
      return showLanguageMenu?.(ctx, { includeHome: false });
    })
  );
}

export default registerProfileHandlers;
