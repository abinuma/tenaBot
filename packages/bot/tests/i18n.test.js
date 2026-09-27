import { describe, expect, it } from 'vitest';
import { buttonPattern, hasTranslation, locales, SUPPORTED_LOCALES, t } from '../src/i18n/index.js';
import {
  formatEmptyTopicMessage,
  formatMainMenuMessage,
  formatMissingTranslationMessage,
  formatTopicListMessage,
} from '../src/utils/messageFormatter.js';
import en from '../src/i18n/locales/en.js';

/**
 * Every string the bot used to hardcode. This table is the contract that keeps the
 * English UI byte-identical after the move to the catalog — if a value is edited here
 * without a deliberate decision, these assertions fail.
 */
const PRE_REFACTOR_ENGLISH = {
  'buttons.language': '🌐 Language / ቋንቋ',
  'buttons.learn': '📚 Learn',
  'buttons.question': '❓ Ask a Question',
  'buttons.assistance': '🆘 Request Help',
  'buttons.profile': '👤 Update Profile',
  'buttons.back': '⬅ Back',
  'buttons.home': '🏠 Main Menu',
  'buttons.next': '➡️ Next',
  'buttons.more': '▶ Watch Video',
  'buttons.accept': 'I understand — continue',
  'buttons.cancel': 'Cancel',
  'buttons.skip': 'Skip',
  'start.welcome': 'Welcome to TenaLink, your Health Education Bot. Please choose your language.',
  'start.languageListUnavailable':
    'The language list is unavailable right now. Please try again in a moment. 🙏',
  'language.prompt': 'Please select your language:\nእባክዎ ቋንቋዎን ይምረጡ፡',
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
  'content.noTopicsYet': 'No health topics are available yet. Please check back soon.',
  'content.unavailable': 'This article is no longer available.\n\nPlease open the topic again.',
  'content.topicsMoved': 'The topics have moved. Opening the current list…',
  'menu.title': 'Welcome to TenaLink 👋',
  'menu.learn': '{label} — browse health topics',
  'menu.language': '{label} — change your language',
  'menu.question': '{label} — send a health question',
  'menu.assistance': '{label} — get help and emergency guidance',
  'menu.profile': '{label} — update optional profile details',
  'question.privateChatOnly': 'Please send your question in a private chat with TenaLink.',
  'question.prompt': 'Please type your question. Telegram allows up to 4,096 characters per message.',
  'question.empty': 'Please type a question, or use /cancel to stop.',
  'question.tooLong': 'Your question is too long. Please keep it under 4,096 characters.',
  'question.submitted': "Your question has been submitted. We'll respond as soon as we can. 🙏",
  'question.cancelled': 'Question submission cancelled.',
  'question.requestCancelled': 'The current request has been cancelled.',
  'assistance.title': '🆘 Help and urgent health concerns',
  'assistance.nonUrgent':
    'For non-urgent health questions, use “{question}” to contact the TenaLink support team.',
  'profile.privateChatOnly': 'Please update your profile in a private chat with TenaLink.',
  'profile.prompt':
    'Updating your profile is optional. You may enter your gender, or skip this field. Use /cancel at any time.',
  'profile.audiencePrompt': 'Who is the health information usually for? You may enter an answer or skip.',
  'profile.invalidField': 'Please enter up to 100 characters, or choose {skip}.',
  'profile.noChanges': 'No profile changes made.',
  'profile.updated': 'Your profile has been updated. Thank you. 🙏',
  'profile.cancelled': 'Profile update cancelled.',
  'errors.unreachable':
    'Sorry, TenaLink cannot reach its service right now. Please try again in a moment. 🙏',
  'errors.rateLimit': 'You are going a little fast. Please wait a minute before trying again.',
  'errors.generic': 'Something went wrong on our side. Please try again.',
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
        '🌐 Language / ቋንቋ — change your language',
        '❓ Ask a Question — send a health question',
        '🆘 Request Help — get help and emergency guidance',
        '👤 Update Profile — update optional profile details',
      ].join('\n')
    );
  });

  it('composes the assistance message with the question button label inlined', () => {
    expect(
      t('en', 'assistance.nonUrgent', { question: t('en', 'buttons.question') })
    ).toBe('For non-urgent health questions, use “❓ Ask a Question” to contact the TenaLink support team.');
  });

  it('composes the invalid profile field message with the Skip label inlined', () => {
    expect(t('en', 'profile.invalidField', { skip: t('en', 'buttons.skip') })).toBe(
      'Please enter up to 100 characters, or choose Skip.'
    );
  });

  it('defaults to English when no language is supplied', () => {
    expect(formatTopicListMessage('English')).toBe(
      '<b>📚 Health Topics</b>\n\nChoose a topic to read in English:'
    );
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
    expect(t('am', 'language.setToast', { name: 'አማርኛ' })).toBe('ቋንቋው ተቀርሯል፦ አማርኛ');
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
  const enKeys = flattenKeys(en);

  it('registers English and Amharic', () => {
    expect(SUPPORTED_LOCALES).toEqual(['en', 'am']);
  });

  it('has no extra keys in English beyond the documented UI text', () => {
    expect(enKeys.sort()).toEqual(Object.keys(PRE_REFACTOR_ENGLISH).sort());
  });

  it.each(SUPPORTED_LOCALES.filter(code => code !== 'en'))(
    'locale %s defines every English key',
    code => {
      const localeKeys = flattenKeys(locales[code]);
      const missing = enKeys.filter(key => !localeKeys.includes(key));
      expect(missing).toEqual([]);
    }
  );

  it('has no stale keys that English does not define', () => {
    const enKeySet = new Set(enKeys);
    SUPPORTED_LOCALES.filter(code => code !== 'en').forEach(code => {
      expect(flattenKeys(locales[code]).filter(key => !enKeySet.has(key))).toEqual([]);
    });
  });

  it('actually translates the main entry points rather than copying English', () => {
    const entryPoints = [
      'buttons.language',
      'buttons.learn',
      'buttons.question',
      'buttons.assistance',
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
    expect(formatTopicListMessage('አማርኛ', 'am')).toBe(
      '<b>📚 የጤና ይዘቶች</b>\n\nበአማርኛ ውስጥ የሚያኩቡትን ይዘት ይምረጡ፡'
    );
  });

  it('names the fallback language in the reader language on the missing-translation screen', () => {
    expect(formatMissingTranslationMessage('አማርኛ', 'am')).toBe(
      '<i>በአማርኛ ውስጥ ያለው ይዘት በቅርብ ይዘጋጃል።</i>\n\nእንደምት በእንግሊዝኛ እንዲሆን ማንበብ ይፈልጋሉ?'
    );
  });

  it('renders the empty-topic notice in Amharic', () => {
    expect(formatEmptyTopicMessage('የእንቅላት ጤና', 'am')).toBe(
      'በ<b>የእንቅላት ጤና</b> ውስጥ የተዘጋጀ ሐረስ ገና የለም።\n\nእባክዎ በቅትር ይመልከቱ።'
    );
  });

  it('renders the main menu with Amharic labels', () => {
    expect(formatMainMenuMessage('am')).toBe(
      [
        'ወደ ቴናሊንክ በደህና መጡ 👋',
        '',
        '📚 ተማር — የጤና ይዘቶችን ይመልከቱ',
        '🌐 ቋንቋ — ቋንቋዎን ይቀይሩ',
        '❓ ጥያቄ ይጠይቁ — የጤና ጥያቄ ይላኩ',
        '🆘 እገዳ ይጠይቁ — እገዳና የአደጋ መምሪያ ያግኙ',
        '👤 መገለጫ ያሻሽሉ — አማራጭ የመገለጫ መረጃ ያሻሽሉ',
      ].join('\n')
    );
  });
});

describe('i18n: buttonPattern', () => {
  it.each(['buttons.language', 'buttons.learn', 'buttons.question', 'buttons.assistance', 'buttons.profile'])(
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
