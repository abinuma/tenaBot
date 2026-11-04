import { CALLBACK, TELEGRAM_CALLBACK_DATA_LIMIT } from './constants.js';

// Telegram rejects callback payloads longer than 64 bytes, so every builder asserts.
function build(prefix, ...parts) {
  const data = [prefix, ...parts].join('_');
  if (Buffer.byteLength(data, 'utf8') > TELEGRAM_CALLBACK_DATA_LIMIT) {
    throw new Error(`Callback data is too long for Telegram: ${data}`);
  }
  return data;
}

export const learnCallback = () => CALLBACK.learn;
export const languageMenuCallback = () => CALLBACK.languageMenu;
export const setLanguageCallback = langCode => build(CALLBACK.setLanguage, langCode);
export const mainMenuCallback = () => CALLBACK.mainMenu;
export const appDownloadCallback = (langCode, gender) =>
  gender
    ? build(CALLBACK.appDownload, gender, langCode)
    : build(CALLBACK.appDownload, langCode);
export const questionSubmissionCallback = (categoryId, langCode) =>
  build(CALLBACK.questionSubmission, categoryId, langCode);
export const categoriesCallback = langCode => build(CALLBACK.categories, langCode);
export const fallbackCategoriesCallback = langCode => build(CALLBACK.fallbackCategories, langCode);
export const categoryCallback = (categoryId, langCode) =>
  build(CALLBACK.category, categoryId, langCode);
export const fallbackCategoryCallback = (categoryId, langCode) =>
  build(CALLBACK.fallbackCategory, categoryId, langCode);
export const categoryPageCallback = (categoryId, langCode, page) =>
  build(CALLBACK.categoryPage, categoryId, langCode, String(page));
export const contentItemCallback = contentId => build(CALLBACK.contentItem, contentId);
