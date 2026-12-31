import apiClient from '../apiClient.js';
import {
  buildCategoryKeyboard,
  buildContentItemKeyboard,
  buildContentListKeyboard,
  buildNearestTopicKeyboard,
} from '../keyboards/navigation.js';
import { buildLanguageKeyboard } from '../keyboards/language.js';
import { buildPersistentKeyboard } from '../keyboards/persistent.js';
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
import { getLanguageName, getLanguages } from '../utils/languages.js';
import {
  clearCategoryNavigation,
  registerCategoryLocationRenderer,
  rememberCategoryLocation,
  refreshCategoryLocation,
} from '../utils/categoryNavigation.js';
import { replySequentially } from '../utils/telegram.js';
import { getRootWelcomeText, getQuestionSubmissionText } from '../data/staticTexts.js';
import { createLogger } from '../utils/logger.js';
import { profileComplete, startProfileSetup } from './profile.js';
import { showAppDownloadOptions } from './appDownload.js';
import { startQuestionIdeaFlow } from './question.js';
import { isRagLanguage, RAG_BROWSE_TREE, showRagPrompt } from './rag.js';
import { isRagConfigured } from '../ragClient.js';

const log = createLogger('content');
import {
  formatContentListMessage,
  formatContentMessage,
  formatTopicListMessage,
  formatUnavailableContentMessage,
  escapeHtml,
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

const PROFILE_TARGETS = Object.freeze([
  ['age', 'targetAgeGroups'],
  ['gender', 'targetGenders'],
  ['religion', 'targetReligions'],
]);

function profileMismatchFields(categories, profile, langCode) {
  const mismatches = categories.map(category =>
    PROFILE_TARGETS.filter(([field, target]) =>
      category[target]?.length && !category[target].includes(profile?.[field])
    ).map(([field]) => field)
  );
  const common = PROFILE_TARGETS.map(([field]) => field).filter(field =>
    mismatches.length && mismatches.every(fields => fields.includes(field))
  );
  const fields = common.length ? common : [...new Set(mismatches.flat())];
  return fields.map(field => t(langCode, `profile.fields.${field}`));
}

function rootCategories(categories) {
  return categories.filter(category => !category.parentCategoryId && category.actionType === 'TOPIC');
}

async function showNoMatchingRootTopics(ctx, langCode, matchingCategories) {
  let languages = [];
  let languageListChecked = false;
  try {
    languages = await getLanguages();
    languageListChecked = true;
  } catch {
    // Continue with the currently selected language when the language list is unavailable.
  }
  if (!languages.some(language => language.code === langCode)) {
    languages = [...languages, { code: langCode, name: await getLanguageName(langCode) }];
  }

  const diagnostics = await Promise.all(languages.map(async language => {
    try {
      const allCategories = await apiClient.listCategories(language.code);
      const matchedCategories = language.code === langCode
        ? matchingCategories
        : await apiClient.listCategories(language.code, ctx.state.telegramChatId);
      const matchedIds = new Set(matchedCategories.map(category => category.id));
      const translatedIds = new Set(allCategories.map(category => category.id));
      const matchedRootIds = new Set(
        matchedCategories
          .filter(category => !category.parentCategoryId)
          .map(category => category.id)
      );
      return {
        language,
        checked: true,
        allRoots: allCategories.filter(category => !category.parentCategoryId),
        matchedRoots: allCategories.filter(category =>
          !category.parentCategoryId && matchedRootIds.has(category.id)
        ),
        matchingDescendants: allCategories.filter(category => matchedIds.has(category.id)),
        untranslatedRoots: allCategories.filter(category =>
          !translatedIds.has(category.id) && !category.parentCategoryId
        ),
      };
    } catch {
      return { language, checked: false, allRoots: [], matchedRoots: [] };
    }
  }));

  const current = diagnostics.find(item => item.language.code === langCode);
  const otherMatches = diagnostics.filter(
    item => item.language.code !== langCode && item.matchedRoots.length
  );
  const otherLanguages = otherMatches.map(item => item.language);
  const otherLanguageNames = otherLanguages.map(language => escapeHtml(language.name)).join(', ');

  if (current?.allRoots.length && current.matchedRoots.length === 0) {
    const details = profileMismatchFields(
      current.allRoots,
      ctx.state.user?.profile,
      langCode
    );
    const detailText = escapeHtml(
      details.join(', ') || t(langCode, 'content.profilePreferences')
    );
    const message = otherLanguages.length
      ? t(langCode, 'content.noTopicsForProfileOtherLanguages', {
          language: escapeHtml(current.language.name),
          details: detailText,
          otherLanguages: otherLanguageNames,
        })
      : t(langCode, 'content.noTopicsForProfile', {
          language: escapeHtml(current.language.name),
          details: detailText,
        });
    return ctx.reply(message, {
      parse_mode: 'HTML',
      ...(otherLanguages.length
        ? buildLanguageKeyboard(otherLanguages, langCode)
        : buildPersistentKeyboard(langCode)),
    });
  }

  if (current?.untranslatedRoots.length) {
    const fallbackLanguage = diagnostics.find(
      item => item.language.code !== langCode && item.allRoots.length
    );
    if (fallbackLanguage) {
      return ctx.reply(
        t(langCode, 'content.noTopicsInLanguage', {
          language: escapeHtml(current.language.name),
          otherLanguages: escapeHtml(fallbackLanguage.language.name),
        }),
        buildLanguageKeyboard([fallbackLanguage.language], langCode)
      );
    }
  }

  if (otherLanguages.length) {
    return ctx.reply(
      t(langCode, 'content.noTopicsInLanguage', {
        language: escapeHtml(current?.language.name ?? await getLanguageName(langCode)),
        otherLanguages: otherLanguageNames,
      }),
      buildLanguageKeyboard(otherLanguages, langCode)
    );
  }

  if (!languageListChecked || diagnostics.some(item => !item.checked)) {
    return ctx.reply(t(langCode, 'content.availabilityUnchecked'), buildPersistentKeyboard(langCode));
  }

  const rootsElsewhere = diagnostics.flatMap(item => item.allRoots);
  if (rootsElsewhere.length) {
    const details = profileMismatchFields(rootsElsewhere, ctx.state.user?.profile, langCode);
    return ctx.reply(
      t(langCode, 'content.noTopicsForOtherProfiles', {
        details: escapeHtml(details.join(', ') || t(langCode, 'content.profilePreferences')),
      }),
      buildPersistentKeyboard(langCode)
    );
  }

  return ctx.reply(t(langCode, 'content.noTopicsAnywhere'));
}

async function showMissingTranslation(ctx, langCode, { categoryId, topicName } = {}) {
  if (!categoryId) return ctx.reply(t(langCode, 'content.noTopicsAnywhere'));

  let languages = [];
  let languageListChecked = false;
  try {
    languages = await getLanguages();
    languageListChecked = true;
  } catch {
    // The selected language still gets a useful no-content message below.
  }
  const languageChecks = await Promise.all(languages
    .filter(language => language.code !== langCode)
    .map(async language => {
      try {
        const result = await apiClient.listPublishedContent({
          categoryId,
          langCode: language.code,
          limit: 1,
        });
        return { language, available: result.content.length > 0, checked: true };
      } catch {
        return { language, available: false, checked: false };
      }
    }));
  const otherLanguages = languageChecks.filter(item => item.available).map(item => item.language);

  const escapedTopic = escapeHtml(topicName || await resolveTopicName(ctx, categoryId, langCode));
  if (otherLanguages.length) {
    return ctx.reply(
      t(langCode, 'content.noContentInLanguage', {
        topic: escapedTopic,
        language: escapeHtml(await getLanguageName(langCode)),
        otherLanguages: otherLanguages.map(language => escapeHtml(language.name)).join(', '),
      }),
      { parse_mode: 'HTML', ...buildLanguageKeyboard(otherLanguages, langCode) }
    );
  }

  if (!languageListChecked || languageChecks.some(item => !item.checked)) {
    return ctx.reply(t(langCode, 'content.availabilityUnchecked'), buildPersistentKeyboard(langCode));
  }

  return ctx.reply(
    t(langCode, 'content.noContentAnywhere', { topic: escapedTopic }),
    { parse_mode: 'HTML', ...buildPersistentKeyboard(langCode) }
  );
}

/** 📚 Learn → active topics in the requested language. */
export async function showTopicList(ctx, langOverride) {
  const langCode = resolveChatLanguage(ctx, langOverride);
  clearCategoryNavigation(ctx);
  const categories = await apiClient.listCategories(langCode, ctx.state.telegramChatId);
  rememberTopicNames(ctx, langCode, categories);
  const roots = rootCategories(categories);
  const langName = await getLanguageName(langCode);
  if (roots.length === 0) return showNoMatchingRootTopics(ctx, langCode, categories);
  updateChatSession(ctx.chat?.id, {
    categoryId: null,
    topicName: null,
    contentById: {},
    contentPage: 1,
  });
  const keyboard = buildCategoryKeyboard(
    roots.map(category => ({ ...category, langCode })),
    langCode,
    null,
    false,
    [],
    { showHomeButton: false }
  );
  const topicListMessage = formatTopicListMessage(langName, langCode);
  return ctx.reply(topicListMessage, {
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
  const appDownloadGender = category.targetGenders?.length === 1
    ? category.targetGenders[0]
    : ctx.state.user?.profile?.gender ?? 'generic';
  updateChatSession(ctx.chat?.id, {
    showAppDownload: Boolean(category.showAppDownload),
    appDownloadGender,
  });
  const children = categories.filter(item => item.parentCategoryId === categoryId);
  if (children.length === 0 && category.showAppDownload) {
    return showTopicContent(ctx, categoryId, langCode, page, { staleButton });
  }
  if (
    children.length === 0 &&
    !category.showAppDownload &&
    !category.showQuestionSubmission
  ) {
    return showTopicContent(ctx, categoryId, langCode, page, { staleButton });
  }

  const introductoryContent = await listIntroductoryContent({
    categoryId,
    contentType: 'INTRODUCTION',
    langCode,
    limit: CONTENT_PAGE_SIZE,
  });
  const questionSubmissionLabel = category.showQuestionSubmission
    ? getQuestionSubmissionText(langCode, ctx.state.user?.profile?.gender).buttonLabel
    : undefined;
  updateChatSession(ctx.chat?.id, {
    categoryId,
    topicName: category.heading || category.name,
    contentById: Object.fromEntries(introductoryContent.map(item => [item.id, item])),
    contentPage: 1,
    showAppDownload: Boolean(category.showAppDownload),
    appDownloadGender,
  });

  return ctx.reply(escapeHtml(category.heading || category.name), {
    parse_mode: 'HTML',
    ...buildCategoryKeyboard(
      children.map(item => ({ ...item, langCode })),
      langCode,
      category.parentCategoryId,
      true,
      introductoryContent,
      {
        showAppDownload: category.showAppDownload,
        appDownloadGender,
        showQuestionSubmission: category.showQuestionSubmission,
        questionSubmissionLabel,
        questionSubmissionCategoryId: category.id,
      }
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
  const { showAppDownload = false, appDownloadGender = 'generic' } = sessionOf(ctx);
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

  const keyboard = buildContentListKeyboard({
    content,
    langCode,
    categoryId,
    parentCategoryId,
    page,
    hasNextPage,
    showAppDownload,
    appDownloadGender,
  });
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
      buildContentItemKeyboard({
        mediaUrl: null,
        categoryId,
        langCode: language,
        showAppDownload: sessionOf(ctx).showAppDownload,
        appDownloadGender: sessionOf(ctx).appDownloadGender,
      })
    );
  }

  const keyboard = buildContentItemKeyboard({
    mediaUrl: content.mediaUrl,
    categoryId,
    langCode: language,
    showAppDownload: sessionOf(ctx).showAppDownload,
    appDownloadGender: sessionOf(ctx).appDownloadGender,
  });

  const chunks = splitForTelegram(formatContentMessage(content));
  await replySequentially(ctx, chunks, {
    parse_mode: 'HTML',
    ...keyboard,
  });
}

export function showMainMenu(ctx) {
  const langCode = resolveChatLanguage(ctx);
  if (!profileComplete(ctx.state.user)) return startProfileSetup(ctx);
  return showTopicList(ctx, langCode, { includeWelcome: false });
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
  registerCategoryLocationRenderer((ctx, categoryId, langCode, { includeWelcome = true } = {}) =>
    categoryId
      ? showCategoryOrContent(ctx, categoryId, langCode)
      : showTopicList(ctx, langCode, { includeWelcome })
  );

  bot.hears(
    buttonPattern('buttons.learn'),
    withFriendlyErrors(ctx => {
      if (!profileComplete(ctx.state.user)) return startProfileSetup(ctx);
      if (isRagConfigured() && isRagLanguage(resolveChatLanguage(ctx))) {
        return showRagPrompt(ctx);
      }
      return showTopicList(ctx);
    })
  );

  // `learn` is kept for menus rendered by earlier versions of the bot.
  bot.action(
    CALLBACK.learn,
    withFriendlyErrors(async ctx => {
      await answerQuietly(ctx);
      if (!profileComplete(ctx.state.user)) return startProfileSetup(ctx);
      if (isRagConfigured() && isRagLanguage(resolveChatLanguage(ctx))) {
        return showRagPrompt(ctx);
      }
      return showTopicList(ctx);
    })
  );

  bot.action(
    RAG_BROWSE_TREE,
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
