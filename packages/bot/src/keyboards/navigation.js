import { Markup } from 'telegraf';
import { t } from '../i18n/index.js';
import { FALLBACK_LANGUAGE } from '../utils/constants.js';
import { getAppDownloadText } from '../data/staticTexts.js';
import {
  categoriesCallback,
  categoryCallback,
  categoryPageCallback,
  contentItemCallback,
  mainMenuCallback,
  appDownloadCallback,
  questionSubmissionCallback,
  fallbackCategoriesCallback,
  fallbackCategoryCallback,
} from '../utils/callbackData.js';

const homeButton = langCode => Markup.button.callback(t(langCode, 'buttons.home'), mainMenuCallback());

// Button labels are capped for readability; the full title is shown with the article.
const MAX_BUTTON_TEXT = 40;
const truncateLabel = text =>
  text.length > MAX_BUTTON_TEXT ? `${text.slice(0, MAX_BUTTON_TEXT - 1)}…` : text;

/**
 * Topic titles are database driven (CategoryTranslation) and are never translated here,
 * so `langCode` is only used for the fixed navigation labels.
 */
export function buildCategoryKeyboard(
  categories,
  langCode,
  backToCategoryId = null,
  showTopicListBack = false,
  introductoryContent = [],
  {
    showAppDownload = false,
    appDownloadGender = 'generic',
    showQuestionSubmission = false,
    questionSubmissionLabel,
    questionSubmissionCategoryId,
    showHomeButton = true,
  } = {}
) {
  const rows = introductoryContent.map(item => [
    Markup.button.callback(truncateLabel(item.title), contentItemCallback(item.id)),
  ]);
  rows.push(...categories
    .filter(category =>
      (!showAppDownload || category.actionType !== 'APP_DOWNLOAD') &&
      (!showQuestionSubmission || category.actionType !== 'QUESTION_SUBMISSION')
    )
    .map(category => [
    category.actionType === 'APP_DOWNLOAD'
      ? Markup.button.callback(truncateLabel(category.name), appDownloadCallback(category.langCode))
      : Markup.button.callback(
          truncateLabel(category.name),
          categoryCallback(category.id, category.langCode)
        ),
    ]));
  if (showAppDownload) {
    rows.push([
      Markup.button.callback(
        getAppDownloadText(langCode, appDownloadGender).buttonLabel,
        appDownloadCallback(langCode, appDownloadGender)
      ),
    ]);
  }
  if (showQuestionSubmission) {
    rows.push([
      Markup.button.callback(
        truncateLabel(questionSubmissionLabel || t(langCode, 'buttons.question')),
        questionSubmissionCallback(questionSubmissionCategoryId, langCode)
      ),
    ]);
  }
  if (backToCategoryId) {
    rows.push([
      Markup.button.callback(
        t(langCode, 'buttons.back'),
        categoryCallback(backToCategoryId, langCode)
      ),
      homeButton(langCode),
    ]);
  } else if (showTopicListBack) {
    rows.push([
      Markup.button.callback(t(langCode, 'buttons.back'), categoriesCallback(langCode)),
      homeButton(langCode),
    ]);
  } else if (showHomeButton) {
    rows.push([homeButton(langCode)]);
  }
  return Markup.inlineKeyboard(rows);
}

export function buildContentListKeyboard({
  content,
  langCode,
  categoryId,
  parentCategoryId,
  page,
  hasNextPage,
  showAppDownload = false,
  appDownloadGender = 'generic',
}) {
  const rows = content.map(item => [
    Markup.button.callback(truncateLabel(item.title), contentItemCallback(item.id)),
  ]);

  if (hasNextPage) {
    rows.push([
      Markup.button.callback(
        t(langCode, 'buttons.next'),
        categoryPageCallback(categoryId, langCode, page + 1)
      ),
    ]);
  }

  if (showAppDownload) {
    rows.push([
      Markup.button.callback(
        getAppDownloadText(langCode, appDownloadGender).buttonLabel,
        appDownloadCallback(langCode, appDownloadGender)
      ),
    ]);
  }

  rows.push([
    Markup.button.callback(
      t(langCode, 'buttons.back'),
      parentCategoryId ? categoryCallback(parentCategoryId, langCode) : categoriesCallback(langCode)
    ),
    homeButton(langCode),
  ]);

  return Markup.inlineKeyboard(rows);
}

export function buildContentItemKeyboard({
  mediaUrl,
  categoryId,
  langCode,
  showAppDownload = false,
  appDownloadGender = 'generic',
}) {
  const rows = [];
  if (mediaUrl) {
    rows.push([Markup.button.url(t(langCode, 'buttons.more'), mediaUrl)]);
  }
  if (showAppDownload) {
    rows.push([
      Markup.button.callback(
        getAppDownloadText(langCode, appDownloadGender).buttonLabel,
        appDownloadCallback(langCode, appDownloadGender)
      ),
    ]);
  }
  if (categoryId) {
    rows.push([
      Markup.button.callback(t(langCode, 'buttons.back'), categoryCallback(categoryId, langCode)),
    ]);
  } else {
    rows.push([
      Markup.button.callback(t(langCode, 'buttons.back'), categoriesCallback(langCode)),
    ]);
  }
  rows.push([homeButton(langCode)]);
  return Markup.inlineKeyboard(rows);
}

/**
 * Shown when there is no content in the requested language. "Yes" re-opens the same
 * screen in the fallback language; "Back" returns to the topic list in the language
 * the user was already browsing.
 */
export function buildMissingTranslationKeyboard({ categoryId, parentCategoryId, langCode }) {
  const yesAction = categoryId
    ? fallbackCategoryCallback(categoryId, FALLBACK_LANGUAGE)
    : fallbackCategoriesCallback(FALLBACK_LANGUAGE);

  return Markup.inlineKeyboard([
    [
      Markup.button.callback(
        t(langCode, 'language.fallbackName'),
        yesAction
      ),
    ],
    [
      ...(categoryId
        ? [Markup.button.callback(
            t(langCode, 'buttons.back'),
            parentCategoryId ? categoryCallback(parentCategoryId, langCode) : categoriesCallback(langCode)
          )]
        : []),
      homeButton(langCode),
    ],
  ]);
}

export function buildNearestTopicKeyboard(category, langCode) {
  const rows = [];
  if (category) {
    const topicAction = category.actionType === 'APP_DOWNLOAD'
      ? appDownloadCallback(langCode)
      : categoryCallback(category.id, langCode);
    rows.push([Markup.button.callback(truncateLabel(category.name), topicAction)]);
  }
  rows.push([Markup.button.callback(
    t(langCode, 'buttons.rootTopics'),
    categoriesCallback(langCode)
  )]);
  return Markup.inlineKeyboard(rows);
}

export default {
  buildCategoryKeyboard,
  buildContentListKeyboard,
  buildContentItemKeyboard,
  buildMissingTranslationKeyboard,
  buildNearestTopicKeyboard,
};
