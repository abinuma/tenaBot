import apiClient from '../apiClient.js';
import persistentKeyboard from '../keyboards/persistent.js';
import {
  buildCategoryKeyboard,
  buildContentItemKeyboard,
  buildContentListKeyboard,
  buildMissingTranslationKeyboard,
} from '../keyboards/navigation.js';
import { getChatSession, resolveChatLanguage, updateChatSession } from '../session/chatSession.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import {
  BUTTON,
  CALLBACK,
  CATEGORIES_PATTERN,
  CATEGORY_PAGE_PATTERN,
  CATEGORY_PATTERN,
  CONTENT_ITEM_PATTERN,
  CONTENT_PAGE_SIZE,
  DEFAULT_LANGUAGE,
  FALLBACK_LANGUAGE_LABEL,
} from '../utils/constants.js';
import { getLanguageName } from '../utils/languages.js';
import { replySequentially } from '../utils/telegram.js';
import { createLogger } from '../utils/logger.js';

const log = createLogger('content');
import {
  formatContentListMessage,
  formatContentMessage,
  formatEmptyTopicMessage,
  formatMainMenuMessage,
  formatMissingTranslationMessage,
  formatTopicListMessage,
  formatUnavailableContentMessage,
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
    topicNames: {
      ...sessionOf(ctx).topicNames,
      [langCode]: Object.fromEntries(categories.map(category => [category.id, category.name])),
    },
  });
}

/** Topic names only come with the topic list, so they are cached per chat. */
async function resolveTopicName(ctx, categoryId, langCode) {
  const cached = sessionOf(ctx).topicNames?.[langCode]?.[categoryId];
  if (cached) return cached;

  try {
    const categories = await apiClient.listCategories(langCode);
    const name = categories.find(category => category.id === categoryId)?.name;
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
      ? formatEmptyTopicMessage(topicName)
      : 'No health topics are available yet. Please check back soon.';
    return ctx.reply(text, topicName ? { parse_mode: 'HTML' } : undefined);
  }

  const langName = await getLanguageName(langCode);
  const keyboard = buildMissingTranslationKeyboard({
    label: FALLBACK_LANGUAGE_LABEL,
    categoryId,
    langCode,
  });
  return ctx.reply(formatMissingTranslationMessage(langName), {
    parse_mode: 'HTML',
    ...keyboard,
  });
}

/** 📚 Learn → active topics in the requested language. */
export async function showTopicList(ctx, langOverride) {
  const langCode = resolveChatLanguage(ctx, langOverride);
  const categories = await apiClient.listCategories(langCode);
  rememberTopicNames(ctx, langCode, categories);

  if (categories.length === 0) return showMissingTranslation(ctx, langCode);

  const langName = await getLanguageName(langCode);
  const keyboard = buildCategoryKeyboard(categories.map(category => ({ ...category, langCode })));
  return ctx.reply(formatTopicListMessage(langName), {
    parse_mode: 'HTML',
    ...keyboard,
  });
}

/** Topic → published articles in the requested language, one page at a time. */
export async function showTopicContent(ctx, categoryId, langOverride, page = 1) {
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

  if (content.length === 0) return showMissingTranslation(ctx, langCode, { categoryId, topicName });

  const langName = await getLanguageName(langCode);
  const hasNextPage = pagination
    ? page < (pagination.totalPages ?? 1)
    : content.length === CONTENT_PAGE_SIZE;

  const keyboard = buildContentListKeyboard({ content, langCode, categoryId, page, hasNextPage });
  return ctx.reply(formatContentListMessage(topicName || 'Articles', langName), {
    parse_mode: 'HTML',
    ...keyboard,
  });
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
      formatUnavailableContentMessage(),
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
  return ctx.reply(formatMainMenuMessage(), persistentKeyboard);
}

export function registerContentHandlers(bot) {
  bot.hears(
    BUTTON.learn,
    withFriendlyErrors(ctx => showTopicList(ctx))
  );

  // `learn` is kept for menus rendered by earlier versions of the bot.
  bot.action(
    CALLBACK.learn,
    withFriendlyErrors(async ctx => {
      await answerQuietly(ctx);
      return showTopicList(ctx);
    })
  );

  bot.action(
    CATEGORIES_PATTERN,
    withFriendlyErrors(async ctx => {
      const [, langCode] = ctx.match;
      await answerQuietly(ctx);
      return showTopicList(ctx, langCode);
    })
  );

  bot.action(
    CATEGORY_PATTERN,
    withFriendlyErrors(async ctx => {
      const [, categoryId, langCode] = ctx.match;
      await answerQuietly(ctx);
      return showTopicContent(ctx, categoryId, langCode, 1);
    })
  );

  bot.action(
    CATEGORY_PAGE_PATTERN,
    withFriendlyErrors(async ctx => {
      const [, categoryId, langCode, page] = ctx.match;
      await answerQuietly(ctx);
      return showTopicContent(ctx, categoryId, langCode, Number(page));
    })
  );

  bot.action(
    CONTENT_ITEM_PATTERN,
    withFriendlyErrors(async ctx => {
      const [, contentId] = ctx.match;
      await answerQuietly(ctx);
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
      await answerQuietly(ctx, 'The topics have moved. Opening the current list…');
      return showTopicList(ctx);
    })
  );
}

export default registerContentHandlers;
