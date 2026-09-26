import { Markup } from 'telegraf';
import { BUTTON, FALLBACK_LANGUAGE } from '../utils/constants.js';
import {
  categoriesCallback,
  categoryCallback,
  categoryPageCallback,
  contentItemCallback,
  mainMenuCallback,
} from '../utils/callbackData.js';

const homeButton = () => Markup.button.callback(BUTTON.home, mainMenuCallback());

// Button labels are capped for readability; the full title is shown with the article.
const MAX_BUTTON_TEXT = 40;
const truncateLabel = text =>
  text.length > MAX_BUTTON_TEXT ? `${text.slice(0, MAX_BUTTON_TEXT - 1)}…` : text;

export function buildCategoryKeyboard(categories) {
  const rows = categories.map(category => [
    Markup.button.callback(
      truncateLabel(category.name),
      categoryCallback(category.id, category.langCode)
    ),
  ]);
  rows.push([homeButton()]);
  return Markup.inlineKeyboard(rows);
}

export function buildContentListKeyboard({ content, langCode, categoryId, page, hasNextPage }) {
  const rows = content.map(item => [
    Markup.button.callback(truncateLabel(item.title), contentItemCallback(item.id)),
  ]);

  if (hasNextPage) {
    rows.push([
      Markup.button.callback(BUTTON.next, categoryPageCallback(categoryId, langCode, page + 1)),
    ]);
  }

  rows.push([
    Markup.button.callback(BUTTON.back, categoryCallback(categoryId, langCode)),
    homeButton(),
  ]);

  return Markup.inlineKeyboard(rows);
}

export function buildContentItemKeyboard({ mediaUrl, categoryId, langCode }) {
  const rows = [];
  if (mediaUrl) rows.push([Markup.button.url(BUTTON.more, mediaUrl)]);
  if (categoryId) {
    rows.push([Markup.button.callback(BUTTON.back, categoryCallback(categoryId, langCode))]);
  }
  rows.push([homeButton()]);
  return Markup.inlineKeyboard(rows);
}

/**
 * Shown when there is no content in the requested language. "Yes" re-opens the same
 * screen in the fallback language; "Back" returns to the topic list in the language
 * the user was already browsing.
 */
export function buildMissingTranslationKeyboard({ label: buttonLabel, categoryId, langCode }) {
  const yesAction = categoryId
    ? categoryCallback(categoryId, FALLBACK_LANGUAGE)
    : categoriesCallback(FALLBACK_LANGUAGE);

  return Markup.inlineKeyboard([
    [Markup.button.callback(`✅ ${buttonLabel}`, yesAction)],
    [
      ...(categoryId ? [Markup.button.callback(BUTTON.back, categoriesCallback(langCode))] : []),
      homeButton(),
    ],
  ]);
}

export default {
  buildCategoryKeyboard,
  buildContentListKeyboard,
  buildContentItemKeyboard,
  buildMissingTranslationKeyboard,
};
