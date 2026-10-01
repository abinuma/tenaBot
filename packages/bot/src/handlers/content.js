import apiClient from '../apiClient.js';
import { buildPersistentKeyboard } from '../keyboards/persistent.js';
import {
  buildCategoryKeyboard,
  buildContentItemKeyboard,
  buildContentListKeyboard,
  buildMissingTranslationKeyboard,
  buildNearestTopicKeyboard,
} from '../keyboards/navigation.js';
import { getChatSession, resolveChatLanguage, updateChatSession } from '../session/chatSession.js';
import { buttonPattern, t } from '../i18n/index.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import {
  CALLBACK,
  CATEGORIES_PATTERN,
  CATEGORY_PAGE_PATTERN,
  CATEGORY_PATTERN,
  FALLBACK_CATEGORIES_PATTERN,
  FALLBACK_CATEGORY_PATTERN,
  CONTENT_ITEM_PATTERN,
  CONTENT_PAGE_SIZE,
  DEFAULT_LANGUAGE,
} from '../utils/constants.js';
import { getLanguageName } from '../utils/languages.js';
import {
  clearCategoryNavigation,
  registerCategoryLocationRenderer,
  rememberCategoryLocation,
  refreshCategoryLocation,
} from '../utils/categoryNavigation.js';
import { replySequentially } from '../utils/telegram.js';
import { createLogger } from '../utils/logger.js';
import { profileComplete, startProfileSetup } from './profile.js';
import { showAppDownloadOptions } from './appDownload.js';
import { startQuestionIdeaFlow } from './question.js';

const log = createLogger('content');
import {
  formatContentListMessage,
  formatContentMessage,
  formatEmptyTopicMessage,
  formatMainMenuMessage,
  formatMissingTranslationMessage,
  formatTopicListMessage,
  formatUnavailableContentMessage,
  escapeHtml,
  hasContentInOtherLanguage,
  splitForTelegram,
} from '../utils/messageFormatter.js';

function answerQuietly(ctx, text) {
  return ctx.answerCbQuery(text).catch(error => {
    log.warn({ err: error }, 'Failed to answer a callback query');
  });
}

function sessionOf(ctx) {
  return getChatSession(ctx.chat?.id) ?? {};
}

function rememberTopicNames(ctx, langCode, categories) {
  updateChatSession(ctx.chat?.id, {
    language: langCode,
    topicParents: {
      ...sessionOf(ctx).topicParents,
      [langCode]: Object.fromEntries(categories.map(category => [category.id, category.parentCategoryId ?? null])),
    },
    topicNames: {
      ...sessionOf(ctx).topicNames,
      [langCode]: Object.fromEntries(categories.map(category => [category.id, category.heading || category.name])),
    },
  });
}

async function listIntroductoryContent(query) {
  try {
    return (await apiClient.listPublishedContent(query)).content;
  } catch (error) {
    log.warn({ err: error, categoryId: query.categoryId }, 'Could not load introductory content; continuing topic navigation');
    return [];
  }
}

function nearestAvailableDescendant(ctx, categories, categoryId) {
  const parentById = new Map();
  for (const parentMap of Object.values(sessionOf(ctx).topicParents ?? {})) {
    for (const [id, parentId] of Object.entries(parentMap ?? {})) parentById.set(id, parentId);
  }
  for (const category of categories) parentById.set(category.id, category.parentCategoryId ?? null);

  const availableById = new Map(categories.map(category => [category.id, category]));
  const visited = new Set([categoryId]);
  let frontier = [categoryId];
  while (frontier.length) {
    const next = [];
    for (const [id, parentId] of parentById) {
      if (parentId && frontier.includes(parentId) && !visited.has(id)) {
        visited.add(id);
        next.push(id);
      }
    }
    const available = next.map(id => availableById.get(id)).filter(Boolean);
    if (available.length) return available[0];
    frontier = next;
  }
  return null;
}

function rememberedTopicName(ctx, categoryId) {
  for (const names of Object.values(sessionOf(ctx).topicNames ?? {})) {
    if (names?.[categoryId]) return names[categoryId];
  }
  return categoryId;
}

async function showUnavailableOldTopic(ctx, categoryId, langCode, categories) {
  const nearest = nearestAvailableDescendant(ctx, categories, categoryId);
  updateChatSession(ctx.chat?.id, {
    contentById: {},
    categoryId: null,
    topicName: null,
    contentPage: null,
  });
  if (!nearest) {
    return ctx.reply(t(langCode, 'content.oldTopicUnavailableNoDescendant', {
      lang: escapeHtml(await getLanguageName(langCode)),
      topic: escapeHtml(rememberedTopicName(ctx, categoryId)),
    }), buildNearestTopicKeyboard(null, langCode));
  }

  return ctx.reply(t(langCode, 'content.oldTopicUnavailable', {
    lang: escapeHtml(await getLanguageName(langCode)),
    topic: escapeHtml(nearest.name),
  }), {
    parse_mode: 'HTML',
    ...buildNearestTopicKeyboard(nearest, langCode),
  });
}

function languageForCategoryButton(ctx, callbackLanguage, explicitFallback = false) {
  const currentLanguage = resolveChatLanguage(ctx);
  if (explicitFallback) {
    updateChatSession(ctx.chat?.id, { browsingLanguageOverride: callbackLanguage });
    return { langCode: callbackLanguage, stale: false };
  }
  const override = sessionOf(ctx).browsingLanguageOverride;
  if (override && callbackLanguage === override) return { langCode: override, stale: false };
  return { langCode: currentLanguage, stale: callbackLanguage !== currentLanguage };
}

/** Topic names only come with the topic list, so they are cached per chat. */
async function resolveTopicName(ctx, categoryId, langCode) {
  const cached = sessionOf(ctx).topicNames?.[langCode]?.[categoryId];
  if (cached) return cached;

  try {
    const categories = await apiClient.listCategories(langCode, ctx.state.telegramChatId);
    const found = categories.find(category => category.id === categoryId);
    const name = found?.heading || found?.name;
    if (name) {
      rememberTopicNames(ctx, langCode, categories);
      return name;
    }
  } catch (error) {
    // A rejected language or an unknown topic only means the name is unavailable;
    // anything else (an outage) still has to surface to the user.
    if (error?.status !== 400) throw error;
  }

  return '';
}

async function showMissingTranslation(ctx, langCode, { categoryId, topicName } = {}) {
  if (!hasContentInOtherLanguage(langCode)) {
    const text = topicName
      ? formatEmptyTopicMessage(topicName, langCode)
      : t(langCode, 'content.noTopicsYet');
    return ctx.reply(text, topicName ? { parse_mode: 'HTML' } : undefined);
  }

  const langName = await getLanguageName(langCode);
  const parentCategoryId = categoryId ? sessionOf(ctx).topicParents?.[langCode]?.[categoryId] : null;
  const keyboard = buildMissingTranslationKeyboard({ categoryId, parentCategoryId, langCode });
  return ctx.reply(formatMissingTranslationMessage(langName, langCode), {
    parse_mode: 'HTML',
    ...keyboard,
  });
}

/** 📚 Learn → active topics in the requested language. */
export async function showTopicList(ctx, langOverride) {
  const langCode = resolveChatLanguage(ctx, langOverride);
  clearCategoryNavigation(ctx);
  const categories = await apiClient.listCategories(langCode, ctx.state.telegramChatId);
  rememberTopicNames(ctx, langCode, categories);
  const roots = categories.filter(category => !category.parentCategoryId);
  const langName = await getLanguageName(langCode);
  const introductoryContent = await listIntroductoryContent({
      rootContent: true,
      contentType: 'INTRODUCTION',
      langCode,
      limit: 100,
    });
  if (roots.length === 0 && introductoryContent.length === 0) return showMissingTranslation(ctx, langCode);
  updateChatSession(ctx.chat?.id, {
    categoryId: null,
    topicName: null,
    contentById: Object.fromEntries(introductoryContent.map(item => [item.id, item])),
    contentPage: 1,
  });
  const keyboard = buildCategoryKeyboard(
    roots.map(category => ({ ...category, langCode })),
    langCode,
    null,
    false,
    introductoryContent
  );
  return ctx.reply(formatTopicListMessage(langName, langCode, roots), {
    parse_mode: 'HTML',
    ...keyboard,
  });
}

async function showCategoryOrContent(ctx, categoryId, langCode, { staleButton = false, page = 1 } = {}) {
  const categories = await apiClient.listCategories(langCode, ctx.state.telegramChatId);
  rememberTopicNames(ctx, langCode, categories);
  const category = categories.find(item => item.id === categoryId);
  if (!category) {
    if (staleButton) return showUnavailableOldTopic(ctx, categoryId, langCode, categories);
    if (await refreshCategoryLocation(ctx, resolveChatLanguage(ctx))) return;
    return showTopicList(ctx, langCode);
  }
  rememberCategoryLocation(ctx, categories, categoryId);
  if (category.actionType === 'APP_DOWNLOAD') return showAppDownloadOptions(ctx, langCode);
  if (category.actionType === 'QUESTION_SUBMISSION') return startQuestionIdeaFlow(ctx, category, langCode);
  const children = categories.filter(item => item.parentCategoryId === categoryId);
  if (children.length === 0) return showTopicContent(ctx, categoryId, langCode, page, { staleButton });

  const introductoryContent = await listIntroductoryContent({
    categoryId,
    contentType: 'INTRODUCTION',
    langCode,
    limit: CONTENT_PAGE_SIZE,
  });
  updateChatSession(ctx.chat?.id, {
    categoryId,
    topicName: category.heading || category.name,
    contentById: Object.fromEntries(introductoryContent.map(item => [item.id, item])),
    contentPage: 1,
  });

  return ctx.reply(escapeHtml(category.heading || category.name), {
    parse_mode: 'HTML',
    ...buildCategoryKeyboard(
      children.map(item => ({ ...item, langCode })),
      langCode,
      category.parentCategoryId,
      true,
      introductoryContent
    ),
  });
}

/** Topic → published articles in the requested language, one page at a time. */
export async function showTopicContent(ctx, categoryId, langOverride, page = 1, { staleButton = false } = {}) {
  const langCode = resolveChatLanguage(ctx, langOverride);
  const { content, pagination } = await apiClient.listPublishedContent({
    categoryId,
    langCode,
    page,
    limit: CONTENT_PAGE_SIZE,
  });

  const topicName = await resolveTopicName(ctx, categoryId, langCode);

  updateChatSession(ctx.chat?.id, {
    language: langCode,
    categoryId,
    topicName,
    contentById: Object.fromEntries(content.map(item => [item.id, item])),
    contentPage: page,
  });

  const parentCategoryId = sessionOf(ctx).topicParents?.[langCode]?.[categoryId] ?? null;
  if (content.length === 0) {
    if (staleButton) {
      const categories = await apiClient.listCategories(langCode, ctx.state.telegramChatId);
      rememberTopicNames(ctx, langCode, categories);
      return showUnavailableOldTopic(ctx, categoryId, langCode, categories);
    }
    return showMissingTranslation(ctx, langCode, { categoryId, topicName });
  }
  if (content.length === 1 && (pagination?.total ?? 1) === 1) {
    return showContentItem(ctx, content[0].id);
  }

  const langName = await getLanguageName(langCode);
  const hasNextPage = pagination
    ? page < (pagination.totalPages ?? 1)
    : content.length === CONTENT_PAGE_SIZE;

  const keyboard = buildContentListKeyboard({ content, langCode, categoryId, parentCategoryId, page, hasNextPage });
  return ctx.reply(
    formatContentListMessage(
      topicName || t(langCode, 'content.articlesHeading'),
      langName,
      langCode
    ),
    {
      parse_mode: 'HTML',
      ...keyboard,
    }
  );
}

/** Articles are read from the per-chat cache so navigation costs no API round-trip. */
async function findContent(ctx, contentId) {
  const session = sessionOf(ctx);
  if (session.contentById?.[contentId]) return session.contentById[contentId];

  if (!session.categoryId) return null;

  const page = session.contentPage ?? 1;
  const { content } = await apiClient.listPublishedContent({
    categoryId: session.categoryId,
    langCode: session.language ?? DEFAULT_LANGUAGE,
    page,
    limit: CONTENT_PAGE_SIZE,
  });

  const found = content.find(item => item.id === contentId) ?? null;
  updateChatSession(ctx.chat?.id, {
    contentById: {
      ...session.contentById,
      ...Object.fromEntries(content.map(item => [item.id, item])),
    },
  });

  return found;
}

/** A single article: bold title, body, optional media button, back and home. */
export async function showContentItem(ctx, contentId) {
  const content = await findContent(ctx, contentId);
  const { categoryId, language } = sessionOf(ctx);

  if (!content) {
    return ctx.reply(
      formatUnavailableContentMessage(language),
      buildContentItemKeyboard({ mediaUrl: null, categoryId, langCode: language })
    );
  }

  const keyboard = buildContentItemKeyboard({
    mediaUrl: content.mediaUrl,
    categoryId,
    langCode: language,
  });

  const chunks = splitForTelegram(formatContentMessage(content));
  await replySequentially(ctx, chunks, {
    parse_mode: 'HTML',
    ...keyboard,
  });
}

export function showMainMenu(ctx) {
  const langCode = resolveChatLanguage(ctx);
  clearCategoryNavigation(ctx);
  return ctx.reply(formatMainMenuMessage(langCode), buildPersistentKeyboard(langCode));
}

async function handleCategoryButton(ctx, categoryId, callbackLanguage, { explicitFallback = false, page = 1 } = {}) {
  await answerQuietly(ctx);
  if (!profileComplete(ctx.state.user)) return startProfileSetup(ctx);
  const selection = languageForCategoryButton(ctx, callbackLanguage, explicitFallback);
  return showCategoryOrContent(ctx, categoryId, selection.langCode, {
    staleButton: selection.stale,
    page,
  });
}

export function registerContentHandlers(bot) {
  registerCategoryLocationRenderer((ctx, categoryId, langCode) =>
    categoryId ? showCategoryOrContent(ctx, categoryId, langCode) : showTopicList(ctx, langCode)
  );

  bot.hears(
    buttonPattern('buttons.learn'),
    withFriendlyErrors(ctx => {
      if (!profileComplete(ctx.state.user)) return startProfileSetup(ctx);
      return showTopicList(ctx);
    })
  );

  // `learn` is kept for menus rendered by earlier versions of the bot.
  bot.action(
    CALLBACK.learn,
    withFriendlyErrors(async ctx => {
      await answerQuietly(ctx);
      if (!profileComplete(ctx.state.user)) return startProfileSetup(ctx);
      return showTopicList(ctx);
    })
  );

  bot.action(
    CATEGORIES_PATTERN,
    withFriendlyErrors(async ctx => {
      const [, callbackLanguage] = ctx.match;
      await answerQuietly(ctx);
      if (!profileComplete(ctx.state.user)) return startProfileSetup(ctx);
      const { langCode } = languageForCategoryButton(ctx, callbackLanguage);
      return showTopicList(ctx, langCode);
    })
  );

  bot.action(
    FALLBACK_CATEGORIES_PATTERN,
    withFriendlyErrors(async ctx => {
      const [, langCode] = ctx.match;
      await answerQuietly(ctx);
      if (!profileComplete(ctx.state.user)) return startProfileSetup(ctx);
      languageForCategoryButton(ctx, langCode, true);
      return showTopicList(ctx, langCode);
    })
  );

  bot.action(
    CATEGORY_PATTERN,
    withFriendlyErrors(async ctx => {
      const [, categoryId, langCode] = ctx.match;
      return handleCategoryButton(ctx, categoryId, langCode);
    })
  );

  bot.action(
    FALLBACK_CATEGORY_PATTERN,
    withFriendlyErrors(async ctx => {
      const [, categoryId, langCode] = ctx.match;
      return handleCategoryButton(ctx, categoryId, langCode, { explicitFallback: true });
    })
  );

  bot.action(
    CATEGORY_PAGE_PATTERN,
    withFriendlyErrors(async ctx => {
      const [, categoryId, langCode, page] = ctx.match;
      return handleCategoryButton(ctx, categoryId, langCode, { page: Number(page) });
    })
  );

  bot.action(
    CONTENT_ITEM_PATTERN,
    withFriendlyErrors(async ctx => {
      const [, contentId] = ctx.match;
      await answerQuietly(ctx);
      if (!profileComplete(ctx.state.user)) return startProfileSetup(ctx);
      return showContentItem(ctx, contentId);
    })
  );

  bot.action(
    CALLBACK.mainMenu,
    withFriendlyErrors(async ctx => {
      await answerQuietly(ctx);
      return showMainMenu(ctx);
    })
  );

  // Menus rendered by earlier versions pointed at the hardcoded topic data.
  bot.action(
    /^(topic|subtopic)_/,
    withFriendlyErrors(async ctx => {
      await answerQuietly(ctx, t(resolveChatLanguage(ctx), 'content.topicsMoved'));
      return showTopicList(ctx);
    })
  );
}

export default registerContentHandlers;
