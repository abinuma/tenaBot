import { fileURLToPath } from 'node:url';

export const DEFAULT_LANGUAGE = 'en';
export const FALLBACK_LANGUAGE = 'en';
export const FALLBACK_LANGUAGE_LABEL = 'English';

export const CONTENT_PAGE_SIZE = 20;
// Per-chat caches hold a page of article bodies, so the number of tracked chats is
// capped and the least recently used chat is dropped when the limit is reached.
export const MAX_TRACKED_CHATS = 200;
export const LANGUAGES_CACHE_MS = 5 * 60 * 1000;

export const TELEGRAM_MESSAGE_LIMIT = 4096;
export const TELEGRAM_CALLBACK_DATA_LIMIT = 64;
export const TELEGRAM_SEND_INTERVAL_MS = 1000;

export const WELCOME_IMAGE_PATH = fileURLToPath(new URL('../assets/tena.jpg', import.meta.url));

export const BUTTON = Object.freeze({
  language: '🌐 Language / ቋንቋ',
  learn: '📚 Learn',
  question: '❓ Ask a Question',
  assistance: '🆘 Request Help',
  profile: '👤 Update Profile',
  back: '⬅ Back',
  home: '🏠 Main Menu',
  next: '➡️ Next',
  more: '▶ Watch Video',
});

export const CALLBACK = Object.freeze({
  learn: 'learn',
  languageMenu: 'lang_menu',
  setLanguage: 'set_lang',
  mainMenu: 'main_menu',
  categories: 'cats',
  category: 'cat',
  categoryPage: 'catpage',
  contentItem: 'item',
});

export const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
export const LANGUAGE_CODE = '[a-z]{2,3}';

export const LANGUAGES_PATTERN = new RegExp(`^${CALLBACK.setLanguage}_(${LANGUAGE_CODE})$`);
export const CATEGORIES_PATTERN = new RegExp(`^${CALLBACK.categories}_(${LANGUAGE_CODE})$`);
export const CATEGORY_PATTERN = new RegExp(`^${CALLBACK.category}_(${UUID})_(${LANGUAGE_CODE})$`);
export const CATEGORY_PAGE_PATTERN = new RegExp(
  `^${CALLBACK.categoryPage}_(${UUID})_(${LANGUAGE_CODE})_(\\d{1,3})$`
);
export const CONTENT_ITEM_PATTERN = new RegExp(`^${CALLBACK.contentItem}_(${UUID})$`);
