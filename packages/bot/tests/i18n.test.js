import { beforeAll, describe, expect, it } from 'vitest';
import { buttonPattern, hasTranslation, loadSystemTexts, locales, SUPPORTED_LOCALES, t } from '../src/i18n/index.js';
import {
  formatEmptyTopicMessage,
  formatMainMenuMessage,
  formatMissingTranslationMessage,
  formatTopicListMessage,
} from '../src/utils/messageFormatter.js';
import en from '../src/i18n/locales/en.js';
import testTranslations from './fixtures/testTranslations.js';

beforeAll(() => {
  loadSystemTexts(testTranslations);
});

/**
 * Every string the bot used to hardcode. This table is the contract that keeps the
 * English UI byte-identical after the move to the catalog — if a value is edited here
 * without a deliberate decision, these assertions fail.
 */
const PRE_REFACTOR_ENGLISH = {
  'buttons.language': '🌐 Language',
  'buttons.learn': '📚 Learn',
  'buttons.question': '❓ Ask a Question',
  'buttons.profile': '👤 My Profile',
  'buttons.back': 'Back',
  'buttons.home': '🏠 Main Menu',
  'buttons.next': 'Next',
  'buttons.more': 'Watch Video',
  'buttons.accept': 'I understand — continue',
  'buttons.cancel': '❌ Cancel',
  'buttons.skip': 'Skip',
  'start.welcome': 'Welcome to TenaLink, your Health Education Bot. Please choose your language.',
  'start.languageListUnavailable':
    'The language list is unavailable right now. Please try again in a moment. 🙏',
  'language.prompt': 'Please select your language:',
  'language.noneAvailable': 'No languages are available right now. Please try again later. 🙏',
  'language.privateChatOnly': 'Language can only be changed in a private chat.',
  'language.chooseAvailable': 'Please choose an available language.',
  'language.setToast': 'Language set to {name}',
  'language.changed': 'Language changed to {name}.\n\nWelcome to TenaLink Health Education Bot.',
  'language.fallbackName': 'English',
  'content.topicListTitle': '📚 Health Topics',
  'content.topicListPrompt': 'Choose a topic to read in {lang}:',
  'content.articleListPrompt': 'Available in {lang}. Select an article:',
  'content.articleListTitlePrefix': '📚 ',
  'content.articlesHeading': 'Articles',
  'content.emptyTopic': 'There is no published article in <b>{topic}</b> yet.\n\nPlease check back soon.',
  'content.missingTranslationTitle': 'Content in {lang} is coming soon.',
  'content.missingTranslationPrompt': 'Would you like to read it in {fallback} instead?',
  'content.noTopicsAnywhere': 'No health topics are available in any active language or profile right now.',
  'content.unavailable': 'This article is no longer available.\n\nPlease open the topic again.',
  'content.topicsMoved': 'The topics have moved. Opening the current list…',
  'menu.title': 'Welcome to TenaLink 👋',
  'menu.learn': '{label} — browse health topics',
  'menu.language': '{label} — change your language',
  'menu.question': '{label} — send a health question',
  'menu.profile': '{label} — view or edit your profile',
  'question.privateChatOnly': 'Please send your question in a private chat with TenaLink.',
  'question.prompt': 'Please type your question. Telegram allows up to 4,096 characters per message.',
  'question.empty': 'Please type a question, or use /cancel to stop.',
  'question.tooLong': 'Your question is too long. Please keep it under 4,096 characters.',
  'question.submitted': "Your question has been submitted. We'll respond as soon as we can. 🙏",
  'question.cancelled': 'Question submission cancelled.',
  'question.requestCancelled': 'The current request has been cancelled.',
  'profile.privateChatOnly': 'Please update your profile in a private chat with TenaLink.',
  'profile.summary':
    'Your profile:\nLanguage: {language}\nAge group: {age}\nGender: {gender}\nReligion: {religion}',
  'profile.agePrompt': 'Select your age group',
  'profile.genderPrompt': 'Select your gender',
  'profile.religionPrompt': 'Select your religion',
  'profile.editPrompt': 'Choose a profile detail to update',
  'profile.optionsUnavailable':
    'These choices are unavailable right now. Please try again later.',
  'profile.unavailable':
    'Your profile could not be loaded. Please try again in a moment.',
  'profile.saved': 'Your details have been saved. Thank you. 🙏',
  'profile.updated': 'Your profile has been updated. Thank you. 🙏',
  'profile.cancelled': 'Profile update cancelled.',
  'profile.reset': 'Preference cleared.',
  'errors.unreachable':
    'We cannot reach the service right now. Please try again in a moment. 🙏',
  'errors.rateLimit':
    'You are sending requests a little too fast. Please wait a moment before trying again.',
  'errors.generic':
    'Something went wrong while processing your request. Please try again later. 🙏',
};

function flattenKeys(source, prefix = '') {
  return Object.entries(source).flatMap(([key, value]) =>
    value && typeof value === 'object'
      ? flattenKeys(value, `${prefix}${key}.`)
      : [`${prefix}${key}`]
  );
}

describe('i18n: English regression', () => {
  it.each(Object.entries(PRE_REFACTOR_ENGLISH))(
    'keeps %s exactly as the bot used to send it',
    (key, expected) => {
      expect(t('en', key)).toBe(expected);
    }
  );

  it('composes the main menu exactly as before, with button labels inlined', () => {
    expect(formatMainMenuMessage('en')).toBe(
      [
        'Welcome to TenaLink 👋',
        '',
        '📚 Learn — browse health topics',
        '🌐 Language — change your language',
        '❓ Ask a Question — send a health question',
        '👤 My Profile — view or edit your profile',
      ].join('\n')
    );
  });

  it('composes the profile summary with variables inlined', () => {
    expect(
      t('en', 'profile.summary', {
        language: 'English',
        age: '18-24',
        gender: 'Female',
        religion: 'None',
      })
    ).toContain('Age group: 18-24');
  });

  it('defaults to English when no language is supplied', () => {
    expect(formatTopicListMessage('English')).toBe('<b>📚 Health Topics</b>');
  });
});

describe('i18n: lookup, fallback and interpolation', () => {
  it('translates a key for a supported language', () => {
    expect(t('am', 'buttons.learn')).toBe('📚 ተማር');
  });

  it('falls back to English for a language with no catalog', () => {
    // Seeded in the database but not yet translated: every string stays readable.
    expect(t('om', 'buttons.learn')).toBe(t('en', 'buttons.learn'));
    expect(t('sid', 'content.articlesHeading')).toBe('Articles');
  });

  it('falls back to English for an unknown or missing language code', () => {
    expect(t('zz', 'buttons.home')).toBe('🏠 Main Menu');
    expect(t(undefined, 'buttons.home')).toBe('🏠 Main Menu');
    expect(t(null, 'buttons.home')).toBe('🏠 Main Menu');
  });

  it('returns the key itself when it is missing everywhere', () => {
    expect(t('en', 'buttons.doesNotExist')).toBe('buttons.doesNotExist');
    expect(t('am', 'buttons.doesNotExist')).toBe('buttons.doesNotExist');
  });

  it('does not resolve inherited object properties as translations', () => {
    expect(t('en', '__proto__')).toBe('__proto__');
    expect(t('en', 'constructor.name')).toBe('constructor.name');
    expect(t('en', 'toString')).toBe('toString');
  });

  it('interpolates named placeholders', () => {
    expect(t('en', 'language.setToast', { name: 'Amharic' })).toBe('Language set to Amharic');
    expect(t('am', 'language.setToast', { name: 'አማርኛ' })).toBe('ቋንቋ ወደ አማርኛ ተቀይሯል');
  });

  it('leaves an unknown placeholder untouched instead of blanking it', () => {
    expect(t('en', 'language.setToast', { wrongKey: 'Amharic' })).toBe('Language set to {name}');
  });

  it('interpolates a nullish value as an empty string', () => {
    expect(t('en', 'language.setToast', { name: null })).toBe('Language set to ');
  });

  it('reports whether a locale defines a key itself', () => {
    expect(hasTranslation('en', 'buttons.learn')).toBe(true);
    expect(hasTranslation('om', 'buttons.learn')).toBe(false);
  });
});

describe('i18n: locale completeness', () => {
  it('registers supported languages', () => {
    expect(SUPPORTED_LOCALES).toContain('en');
    expect(SUPPORTED_LOCALES).toContain('am');
  });

  it('has comprehensive English catalog', () => {
    const enKeys = flattenKeys(locales.en);
    expect(enKeys.length).toBeGreaterThanOrEqual(Object.keys(PRE_REFACTOR_ENGLISH).length);
    Object.keys(PRE_REFACTOR_ENGLISH).forEach(key => {
      expect(enKeys).toContain(key);
    });
  });

  it.each(['am', 'ktb'])('locale %s defines every English key', code => {
    const enKeys = flattenKeys(locales.en);
    const localeKeys = flattenKeys(locales[code]);
    const missing = enKeys.filter(key => !localeKeys.includes(key));
    expect(missing).toEqual([]);
  });

  it.each(['am', 'ktb'])('has no stale keys in %s that English does not define', code => {
    const enKeys = flattenKeys(locales.en);
    const enKeySet = new Set(enKeys);
    expect(flattenKeys(locales[code]).filter(key => !enKeySet.has(key))).toEqual([]);
  });

  it('actually translates the main entry points rather than copying English', () => {
    const entryPoints = [
      'buttons.language',
      'buttons.learn',
      'buttons.question',
      'buttons.profile',
      'start.welcome',
      'language.prompt',
      'content.topicListTitle',
      'menu.title',
      'errors.generic',
    ];
    const untranslated = entryPoints.filter(key => t('am', key) === t('en', key));
    expect(untranslated).toEqual([]);
  });
});

describe('i18n: switching language changes the rendered screen', () => {
  it('renders the topic list in Amharic', () => {
    expect(formatTopicListMessage('አማርኛ', 'am')).toBe('<b>📚 የጤና ይዘቶች</b>');
  });

  it('names the fallback language in the reader language on the missing-translation screen', () => {
    expect(formatMissingTranslationMessage('አማርኛ', 'am')).toBe(
      '<i>በአማርኛ ውስጥ ያለው ይዘት በቅርብ ይዘጋጃል።</i>\n\nወይስ በእንግሊዝኛ ማንበብ ይፈልጋሉ?'
    );
  });

  it('renders the empty-topic notice in Amharic', () => {
    expect(formatEmptyTopicMessage('የእንቅላት ጤና', 'am')).toBe(
      'በ<b>የእንቅላት ጤና</b> ስር የተዘጋጀ ጽሑፍ ገና የለም።\n\nእባክዎ በቅርቡ ይመልከቱ።'
    );
  });

  it('renders the main menu with Amharic labels', () => {
    expect(formatMainMenuMessage('am')).toBe(
      [
        'እንኳን ወደ ጤናሊንክ በደህና መጡ 👋',
        '',
        '📚 ተማር — የጤና ይዘቶችን ይመልከቱ',
        '🌐 ቋንቋ — ቋንቋዎን ይቀይሩ',
        '❓ ጥያቄ ይጠይቁ — የጤና ጥያቄ ይላኩ',
        '👤 መገለጫዬ — መገለጫዎን ይመልከቱ ወይም ያሻሽሉ',
      ].join('\n')
    );
  });
});

describe('i18n: buttonPattern', () => {
  it.each(['buttons.language', 'buttons.learn', 'buttons.question', 'buttons.profile'])(
    'matches the %s label in every shipped language',
    key => {
      const pattern = buttonPattern(key);
      SUPPORTED_LOCALES.forEach(code => {
        expect(pattern.test(t(code, key))).toBe(true);
      });
    }
  );

  it('is anchored, so unrelated text cannot trigger a flow', () => {
    const pattern = buttonPattern('buttons.learn');
    expect(pattern.test('Please learn to code')).toBe(false);
    expect(pattern.test('📚 Learn more about this')).toBe(false);
    expect(pattern.test('📚')).toBe(false);
  });

  it('rejects a language that is not shipped, whose label the keyboard never shows', () => {
    expect(buttonPattern('buttons.learn').test('📚 ተማርህ')).toBe(false);
  });

  it('reuses one compiled pattern so listeners stay cheap', () => {
    expect(buttonPattern('buttons.learn')).toBe(buttonPattern('buttons.learn'));
  });

  it('throws rather than matching a key that has no label', () => {
    expect(() => buttonPattern('buttons.notAButton')).toThrow('No button label is defined');
  });
});
