import { FALLBACK_LANGUAGE } from '../utils/constants.js';
import { createLogger } from '../utils/logger.js';
import { EMERGENCY_FALLBACK_TEXTS } from './emergencyFallback.js';

const log = createLogger('i18n');

// RAG-supported language fallbacks for the persistent keyboard and app prompt.
// Database translations still take precedence when they are available.
const RAG_UI_FALLBACKS = Object.freeze({
  en: {
    'language.setToast': 'Language set to {name}',
    'buttons.language': '🌐 Language',
    'buttons.learn': '📚 Learn',
    'buttons.question': '❓ Ask a Question',
    'buttons.getApp': '📱 Get App',
    'buttons.profile': '👤 My Profile',
  },
  am: {
    'language.setToast': 'ቋንቋ ወደ {name} ተቀናብሯል',
    'buttons.language': '🌐 ቋንቋ',
    'buttons.learn': '📚 ተማር',
    'buttons.question': '❓ ጥያቄ ይጠይቁ',
    'buttons.getApp': '📱 የሞባይል መተግበሪያ ያግኙ',
    'buttons.profile': '👤 መገለጫዬ',
  },
  om: {
    'language.setToast': 'Afaan gara {name}tti qindaa\'e',
    'buttons.language': '🌐 Afaan',
    'buttons.learn': '📚 Baradhu',
    'buttons.question': '❓ Gaaffii gaafadhu',
    'buttons.getApp': '📱 Appii argadhu',
    'buttons.profile': '👤 Profaayila koo',
    'appDownload.generic.buttonLabel': 'Appii argadhu',
    'appDownload.generic.prompt': 'Appii TenaLink fayyadamuuf bakka buufattu filadhu:',
    'appDownload.male.buttonLabel': 'Appii argadhu',
    'appDownload.male.prompt': 'Appii TenaLink fayyadamuuf bakka buufattu filadhu:',
    'appDownload.female.buttonLabel': 'Appii argadhu',
    'appDownload.female.prompt': 'Appii TenaLink fayyadamuuf bakka buufattu filadhu:',
  },
  ti: {
    'language.setToast': 'ቋንቋ ናብ {name} ተዳልዩ',
    'buttons.language': '🌐 ቋንቋ',
    'buttons.learn': '📚 ተማሃር',
    'buttons.question': '❓ ሕቶ ሕተት',
    'buttons.getApp': '📱 መተግበሪ ኣግኝ',
    'buttons.profile': '👤 መገለጺየ',
    'appDownload.generic.buttonLabel': 'መተግበሪ ኣግኝ',
    'appDownload.generic.prompt': 'ናይ ቴናሊንክ መተግበሪ ንምውራድ ቦታ ምረጽ፦',
    'appDownload.male.buttonLabel': 'መተግበሪ ኣግኝ',
    'appDownload.male.prompt': 'ናይ ቴናሊንክ መተግበሪ ንምውራድ ቦታ ምረጽ፦',
    'appDownload.female.buttonLabel': 'መተግበሪ ኣግኝ',
    'appDownload.female.prompt': 'ናይ ቴናሊንክ መተግበሪ ንምውራድ ቦታ ምረጽ፦',
  },
  so: {
    'language.setToast': 'Luqadda waxaa loo dejiyay {name}',
    'buttons.language': '🌐 Luuqad',
    'buttons.learn': '📚 Baro',
    'buttons.question': '❓ Weydii Su\'aal',
    'buttons.getApp': '📱 Hel App-ka',
    'buttons.profile': '👤 Profile-kayga',
    'appDownload.generic.buttonLabel': 'Hel App-ka',
    'appDownload.generic.prompt': 'Dooro meesha aad ka soo dejisanayso app-ka TenaLink:',
    'appDownload.male.buttonLabel': 'Hel App-ka',
    'appDownload.male.prompt': 'Dooro meesha aad ka soo dejisanayso app-ka TenaLink:',
    'appDownload.female.buttonLabel': 'Hel App-ka',
    'appDownload.female.prompt': 'Dooro meesha aad ka soo dejisanayso app-ka TenaLink:',
  },
});

/**
 * In-memory translation store populated from the database via the API.
 * Structure: { [langCode]: { [key]: value } }
 * Initialized with emergency English fallback catalog so it's ready synchronously.
 */
let loadedTranslations = {
  [FALLBACK_LANGUAGE]: { ...EMERGENCY_FALLBACK_TEXTS },
};
let lastFetchTime = 0;
let refreshTimer = null;

const PLACEHOLDER = /\{(\w+)\}/g;

function interpolate(template, params) {
  if (!params) return template;
  return template.replaceAll(PLACEHOLDER, (match, name) =>
    Object.hasOwn(params, name) ? String(params[name] ?? '') : match
  );
}

function resolveRawString(langCode, key) {
  // Check exact key in requested language
  const langCatalog = loadedTranslations[langCode];
  if (langCatalog) {
    if (typeof langCatalog[key] === 'string') return langCatalog[key];
    if (typeof langCatalog[`messages.${key}`] === 'string') return langCatalog[`messages.${key}`];
  }

  const normalizedLangCode = (langCode ?? '').trim().toLowerCase();
  const ragFallback = RAG_UI_FALLBACKS[normalizedLangCode]
    ?? (normalizedLangCode === 'or' ? RAG_UI_FALLBACKS.om : undefined)
    ?? (['som', 'somali'].includes(normalizedLangCode) ? RAG_UI_FALLBACKS.so : undefined);
  if (ragFallback && typeof ragFallback[key] === 'string') return ragFallback[key];

  // Check English fallback from loaded translations
  const enCatalog = loadedTranslations[FALLBACK_LANGUAGE];
  if (enCatalog) {
    if (typeof enCatalog[key] === 'string') return enCatalog[key];
    if (typeof enCatalog[`messages.${key}`] === 'string') return enCatalog[`messages.${key}`];
  }

  // Check emergency hardcoded English fallback
  if (typeof EMERGENCY_FALLBACK_TEXTS[key] === 'string') {
    return EMERGENCY_FALLBACK_TEXTS[key];
  }
  if (typeof EMERGENCY_FALLBACK_TEXTS[`messages.${key}`] === 'string') {
    return EMERGENCY_FALLBACK_TEXTS[`messages.${key}`];
  }

  return undefined;
}

const reported = new Set();

/**
 * Translates a message key into the user's language.
 *
 * Fallback order:
 * 1. Selected user language from database cache
 * 2. English translation from database cache
 * 3. Essential hardcoded emergency English fallback
 * 4. The key itself
 */
export function t(langCode, key, params) {
  const template = resolveRawString(langCode, key);

  if (typeof template !== 'string') {
    if (!reported.has(key)) {
      reported.add(key);
      log.warn({ key, langCode }, 'Missing translation; falling back to key name');
    }
    return key;
  }

  return interpolate(template, params);
}

/** Whether a locale defines a key itself in the database cache. */
export function hasTranslation(langCode, key) {
  const langCatalog = loadedTranslations[langCode];
  if (!langCatalog) return false;
  return (
    typeof langCatalog[key] === 'string' ||
    typeof langCatalog[`messages.${key}`] === 'string'
  );
}

/**
 * Loads system texts into the in-memory cache.
 * Accepts { [langCode]: { [key]: value } }
 */
export function loadSystemTexts(catalog) {
  if (!catalog || typeof catalog !== 'object') return;
  loadedTranslations = { ...loadedTranslations, ...catalog };
  lastFetchTime = Date.now();
  buttonPatterns.clear();
}

/**
 * Fetches system text translations from the API and populates the cache.
 */
export async function refreshSystemTexts(apiClient) {
  if (!apiClient) return false;
  try {
    const data = await apiClient.listSystemTexts();
    if (data && typeof data === 'object') {
      loadSystemTexts(data);
      log.info(
        { languages: Object.keys(loadedTranslations), count: Object.keys(data).length },
        'Loaded system text translations from database'
      );
      return true;
    }
  } catch (error) {
    log.warn({ err: error.message }, 'Failed to refresh system texts from API; using current cache or emergency fallback');
  }
  return false;
}

/**
 * Initializes i18n with an API client and sets up background polling.
 */
export async function initI18n(apiClient, { refreshIntervalMs = 5 * 60 * 1000 } = {}) {
  await refreshSystemTexts(apiClient);

  if (refreshTimer) clearInterval(refreshTimer);
  if (refreshIntervalMs > 0) {
    refreshTimer = setInterval(() => {
      refreshSystemTexts(apiClient).catch(() => {});
    }, refreshIntervalMs);
    // Allow process to exit cleanly if needed
    if (refreshTimer.unref) refreshTimer.unref();
  }
}

// Telegraf builds `^…$` string triggers with this same character class.
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Dynamically matching RegExp class for button labels across all active languages.
 */
class DynamicButtonPattern extends RegExp {
  constructor(getKeyLabels) {
    super('^$');
    this.getKeyLabels = getKeyLabels;
  }

  exec(str) {
    if (typeof str !== 'string') return null;
    const labels = this.getKeyLabels();
    return labels.includes(str) ? Object.assign([str], { index: 0, input: str }) : null;
  }

  test(str) {
    if (typeof str !== 'string') return false;
    return this.getKeyLabels().includes(str);
  }
}

const buttonPatterns = new Map();

/**
 * A locale-agnostic matcher for a reply-keyboard button.
 * Matches the button label across all loaded languages in the database.
 */
export function buttonPattern(key) {
  const cached = buttonPatterns.get(key);
  if (cached) return cached;

  const getLabels = () => {
    const langs = new Set([
      ...Object.keys(loadedTranslations),
      FALLBACK_LANGUAGE,
      'en',
      'am',
      'ktb',
    ]);
    const labels = [];
    for (const code of langs) {
      const label = t(code, key);
      if (typeof label === 'string' && label.length > 0 && label !== key) {
        labels.push(label);
      }
    }
    // Also include emergency fallback label directly
    const emergency =
      EMERGENCY_FALLBACK_TEXTS[key] ?? EMERGENCY_FALLBACK_TEXTS[`messages.${key}`];
    if (emergency) labels.push(emergency);

    return [...new Set(labels)];
  };

  const initialLabels = getLabels();
  if (initialLabels.length === 0) {
    throw new Error(`No button label is defined for "${key}"`);
  }

  const pattern = new DynamicButtonPattern(getLabels);
  buttonPatterns.set(key, pattern);
  return pattern;
}

// ── Backward-compatible helper functions ─────────────────────────────────

export function getLanguageOptionLabel(langCode, languageCode, fallbackName) {
  // The language menu receives fallbackName from the admin-managed Language.name
  // field. Prefer that value so admin edits are reflected immediately.
  if (fallbackName) return fallbackName;
  const label = t(langCode, `languageNames.${languageCode}`);
  if (label && label !== `languageNames.${languageCode}`) return label;
  return fallbackName ?? languageCode;
}

export function getRootWelcomeText(langCode, gender) {
  const audience = gender === 'male' || gender === 'female' ? gender : 'generic';
  const specific = t(langCode, `rootWelcome.${audience}`);
  if (specific && specific !== `rootWelcome.${audience}`) return specific;
  return t(langCode, 'rootWelcome.generic');
}

export function getAppDownloadText(langCode, gender) {
  const audience = gender === 'male' || gender === 'female' ? gender : 'generic';
  return {
    buttonLabel: t(langCode, `appDownload.${audience}.buttonLabel`),
    prompt: t(langCode, `appDownload.${audience}.prompt`),
    appStoreLabel: t(langCode, `appDownload.${audience}.appStoreLabel`),
    playStoreLabel: t(langCode, `appDownload.${audience}.playStoreLabel`),
  };
}

export function getQuestionSubmissionText(langCode, gender) {
  const audience = gender === 'male' || gender === 'female' ? gender : 'generic';
  return {
    buttonLabel: t(langCode, `questionSubmission.${audience}.buttonLabel`),
  };
}

/**
 * Builds nested message tree for backward compatibility with `locales[langCode]` access.
 */
function getMessagesTree(langCode) {
  const result = {};
  const catalog = {
    ...EMERGENCY_FALLBACK_TEXTS,
    ...(loadedTranslations[FALLBACK_LANGUAGE] || {}),
    ...(loadedTranslations[langCode] || {}),
  };

  for (const [key, val] of Object.entries(catalog)) {
    if (typeof val !== 'string') continue;
    const cleanKey = key.startsWith('messages.') ? key.slice('messages.'.length) : key;
    const parts = cleanKey.split('.');
    let curr = result;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!curr[parts[i]] || typeof curr[parts[i]] !== 'object') {
        curr[parts[i]] = {};
      }
      curr = curr[parts[i]];
    }
    curr[parts[parts.length - 1]] = val;
  }
  return result;
}

export const locales = new Proxy(
  {},
  {
    get(_target, prop) {
      if (typeof prop === 'string') {
        return getMessagesTree(prop);
      }
      return undefined;
    },
  }
);

export const SUPPORTED_LOCALES = new Proxy([], {
  get(_target, prop) {
    const list = [
      ...new Set([
        FALLBACK_LANGUAGE,
        ...Object.keys(loadedTranslations),
        'en',
        'am',
        'ktb',
      ]),
    ];
    if (prop === 'length') return list.length;
    if (prop === Symbol.iterator) return list[Symbol.iterator].bind(list);
    return list[prop];
  },
});

export default {
  t,
  hasTranslation,
  buttonPattern,
  loadSystemTexts,
  refreshSystemTexts,
  initI18n,
  getLanguageOptionLabel,
  getRootWelcomeText,
  getAppDownloadText,
  getQuestionSubmissionText,
  locales,
  SUPPORTED_LOCALES,
};
