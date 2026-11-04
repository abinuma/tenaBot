import { FALLBACK_LANGUAGE } from '../utils/constants.js';
import { createLogger } from '../utils/logger.js';
import { locales as staticLocales } from '../data/staticTexts.js';

const log = createLogger('i18n');

function deepFreeze(value) {
  Object.values(value).forEach(child => {
    if (child && typeof child === 'object') deepFreeze(child);
  });
  return Object.freeze(value);
}

/**
 * Locale messages are defined in data/staticTexts.js. Add new language messages and its
 * language-name labels there; the bot reads the catalog from that single file.
 *
 * Languages seeded in the database but not listed here are still selectable by the user
 * — they simply fall back to English for every string.
 */
const locales = deepFreeze({ ...staticLocales });

/** The frozen catalogs, exposed so tooling can audit coverage. */
export { locales };

/** Configured fallback locale is used last, with English as a final safety net. */
const FALLBACK = locales[FALLBACK_LANGUAGE] ?? locales.en;

export const SUPPORTED_LOCALES = Object.freeze(Object.keys(locales));

const PLACEHOLDER = /\{(\w+)\}/g;

/** Keeps `buttons.learn` from reaching `Object.prototype` or an inherited property. */
function readPath(source, key) {
  if (!source || typeof key !== 'string') return undefined;

  let current = source;
  for (const segment of key.split('.')) {
    if (typeof current !== 'object' || !Object.hasOwn(current, segment)) return undefined;
    current = current[segment];
  }
  return current;
}

function interpolate(template, params) {
  if (!params) return template;
  // An unknown placeholder is left untouched on purpose: a visible `{name}` in a chat is
  // a far better bug report than a silently blank gap.
  return template.replaceAll(PLACEHOLDER, (match, name) =>
    Object.hasOwn(params, name) ? String(params[name] ?? '') : match
  );
}

// A missing key is a programming error, not a user-facing condition, so each one is
// reported once instead of once per render.
const reported = new Set();

/**
 * Resolves a message for a language.
 *
 * Lookup order: the requested locale, then English, then the key itself. Placeholders
 * are written `{name}` and supplied through `params`.
 *
 * @param {string} langCode ISO code of the user's language, e.g. 'am'.
 * @param {string} key       Dot path into the locale file, e.g. 'buttons.learn'.
 * @param {object} [params]  Placeholder values for the key.
 * @returns {string} The translated text.
 */
export function t(langCode, key, params) {
  const template = readPath(locales[langCode], key) ?? readPath(FALLBACK, key);

  if (typeof template !== 'string') {
    if (!reported.has(key)) {
      reported.add(key);
      log.warn({ key, langCode }, 'Missing translation; falling back to the key name');
    }
    return key;
  }

  return interpolate(template, params);
}

/** Whether a locale defines a key itself, ignoring the English fallback. */
export function hasTranslation(langCode, key) {
  return typeof readPath(locales[langCode], key) === 'string';
}

// Telegraf builds `^…$` string triggers with this same character class.
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const buttonPatterns = new Map();

/**
 * A locale-agnostic matcher for a reply-keyboard button.
 *
 * Telegram echoes back the exact label a user taps, so a listener for "Learn" has to
 * match that label in every shipped language. The alternation is anchored, mirroring how
 * Telegraf treats a plain string trigger, so unrelated text cannot trigger the flow.
 *
 * @param {string} key Locale key of the button, e.g. 'buttons.learn'.
 * @returns {RegExp} Matcher for every shipped spelling of that button.
 */
export function buttonPattern(key) {
  const cached = buttonPatterns.get(key);
  if (cached) return cached;

  // Include English fallback labels too: a partially translated future locale can
  // display English for one key while the rest of its keyboard is localized.
  const labels = [
    ...new Set([...SUPPORTED_LOCALES, FALLBACK_LANGUAGE].map(code => t(code, key))),
  ].filter(label => typeof label === 'string' && label.length > 0);

  if (labels.length === 0 || labels.includes(key)) {
    throw new Error(`No button label is defined for "${key}"`);
  }

  const pattern = new RegExp(`^(?:${labels.map(escapeRegExp).join('|')})$`);
  buttonPatterns.set(key, pattern);
  return pattern;
}

export default { t, hasTranslation, buttonPattern, SUPPORTED_LOCALES };
