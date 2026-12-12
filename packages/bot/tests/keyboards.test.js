import { beforeAll, describe, expect, it } from 'vitest';
import { buildPersistentKeyboard } from '../src/keyboards/persistent.js';
import { buildLanguageKeyboard } from '../src/keyboards/language.js';
import {
  buildCategoryKeyboard,
  buildContentItemKeyboard,
  buildContentListKeyboard,
  buildMissingTranslationKeyboard,
} from '../src/keyboards/navigation.js';
import { buttonPattern, loadSystemTexts, SUPPORTED_LOCALES, t } from '../src/i18n/index.js';
import testTranslations from './fixtures/testTranslations.js';

beforeAll(() => {
  loadSystemTexts(testTranslations);
});

const CATEGORY = { id: '123e4567-e89b-12d3-a456-426614174000', name: 'Nutrition', langCode: 'en' };
const CONTENT = [{ id: '223e4567-e89b-12d3-a456-426614174000', title: 'Balanced Diet' }];

/** The builders return a Telegraf `Markup` whose payload is spread into ctx.reply(). */
function inlineKeyboardOf(keyboard) {
  return keyboard.reply_markup.inline_keyboard;
}

/** Every callback_data in a keyboard, flattened, so two languages can be compared. */
function actionData(keyboard) {
  return inlineKeyboardOf(keyboard)
    .flat()
    .map(button => button.callback_data ?? button.url);
}

/** Every visible label in a keyboard, flattened. */
function labels(keyboard) {
  return inlineKeyboardOf(keyboard).flat().map(button => button.text);
}

/** The action verb of a callback_data, i.e. everything before the first separator. */
function actionTypes(keyboard) {
  return actionData(keyboard).map(data => String(data).split('_')[0]);
}

describe('keyboards: action identifiers are language independent', () => {
  it('keeps the same action types in the same order in English and Amharic', () => {
    const shared = {
      content: CONTENT,
      categoryId: CATEGORY.id,
      page: 1,
      hasNextPage: true,
      mediaUrl: 'https://example.com/video',
    };

    expect(actionTypes(buildContentListKeyboard({ ...shared, langCode: 'en' }))).toEqual(
      actionTypes(buildContentListKeyboard({ ...shared, langCode: 'am' }))
    );
    expect(actionTypes(buildContentItemKeyboard({ ...shared, langCode: 'en' }))).toEqual(
      actionTypes(buildContentItemKeyboard({ ...shared, langCode: 'am' }))
    );
    expect(actionTypes(buildCategoryKeyboard([CATEGORY], 'en'))).toEqual(
      actionTypes(buildCategoryKeyboard([{ ...CATEGORY, langCode: 'am' }], 'am'))
    );
    expect(
      actionTypes(buildMissingTranslationKeyboard({ categoryId: CATEGORY.id, langCode: 'en' }))
    ).toEqual(
      actionTypes(buildMissingTranslationKeyboard({ categoryId: CATEGORY.id, langCode: 'am' }))
    );
  });

  it('never embeds a translated label in callback_data', () => {
    const keyboard = buildContentListKeyboard({
      content: CONTENT,
      categoryId: CATEGORY.id,
      langCode: 'am',
      page: 1,
      hasNextPage: true,
    });
    const payloads = actionData(keyboard).join(' ');

    SUPPORTED_LOCALES.forEach(code => {
      ['buttons.back', 'buttons.home', 'buttons.next', 'buttons.learn'].forEach(key => {
        expect(payloads).not.toContain(t(code, key));
      });
    });
  });

  it('keeps the exact English callback payloads the bot has always sent', () => {
    const id = '123e4567-e89b-12d3-a456-426614174000';
    expect(
      actionData(buildContentItemKeyboard({ mediaUrl: null, categoryId: id, langCode: 'en' }))
    ).toEqual([`cat_${id}_en`, 'main_menu']);
    expect(
      actionData(
        buildContentListKeyboard({
          content: CONTENT,
          categoryId: id,
          langCode: 'am',
          page: 2,
          hasNextPage: true,
        })
      )
    ).toEqual([`item_${CONTENT[0].id}`, `catpage_${id}_am_3`, 'cats_am', 'main_menu']);
  });

  it('points the fallback button at English no matter which language the user reads', () => {
    // Switching the UI language must not change where "read in English" navigates to.
    expect(
      actionData(buildMissingTranslationKeyboard({ categoryId: CATEGORY.id, langCode: 'am' }))[0]
    ).toBe(`catfb_${CATEGORY.id}_en`);
    expect(actionData(buildMissingTranslationKeyboard({ langCode: 'am' }))[0]).toBe('catsfb_en');
  });

  it('encodes the browsing language in the payload, not the label', () => {
    const id = '123e4567-e89b-12d3-a456-426614174000';
    const english = buildContentItemKeyboard({ mediaUrl: null, categoryId: id, langCode: 'en' });
    const amharic = buildContentItemKeyboard({ mediaUrl: null, categoryId: id, langCode: 'am' });

    expect(inlineKeyboardOf(english)[0][0].callback_data).toBe(`cat_${id}_en`);
    expect(inlineKeyboardOf(amharic)[0][0].callback_data).toBe(`cat_${id}_am`);
    expect(labels(english)[0]).not.toBe(labels(amharic)[0]);
  });
});

describe('keyboards: labels follow the requested language', () => {
  it('translates navigation labels but leaves database-driven topic names alone', () => {
    const english = buildCategoryKeyboard([{ ...CATEGORY, langCode: 'en' }], 'en');
    const amharic = buildCategoryKeyboard([{ ...CATEGORY, langCode: 'am' }], 'am');

    // The topic title comes from CategoryTranslation via the API.
    expect(labels(english)[0]).toBe('Nutrition');
    expect(labels(amharic)[0]).toBe('Nutrition');
    expect(labels(english)[1]).toBe('🏠 Main Menu');
    expect(labels(amharic)[1]).toBe('🏠 ዋና ማውጫ');
  });

  it('names the fallback language on the missing-translation button', () => {
    const keyboard = buildMissingTranslationKeyboard({ langCode: 'am' });
    expect(labels(keyboard)[0]).toBe('እንግሊዝኛ');
    expect(labels(buildMissingTranslationKeyboard({ langCode: 'en' }))[0]).toBe('English');
  });

  it('keeps the language list from the database and translates only the home button', () => {
    const languages = [
      { code: 'am', name: 'Amharic' },
      { code: 'en', name: 'English' },
    ];
    const keyboard = buildLanguageKeyboard(languages, 'am');

    expect(labels(keyboard)).toEqual(['አማርኛ', 'እንግሊዝኛ', '🏠 ዋና ማውጫ']);
    expect(actionData(keyboard)).toEqual(['set_lang_am', 'set_lang_en', 'main_menu']);
  });

  it('omits the home button when includeHome is false during onboarding', () => {
    const languages = [
      { code: 'am', name: 'Amharic' },
      { code: 'en', name: 'English' },
    ];
    const keyboard = buildLanguageKeyboard(languages, 'am', { includeHome: false });

    expect(labels(keyboard)).toEqual(['አማርኛ', 'እንግሊዝኛ']);
    expect(actionData(keyboard)).toEqual(['set_lang_am', 'set_lang_en']);
  });
});

describe('keyboards: persistent reply keyboard', () => {
  it('renders the same layout with translated labels', () => {
    const english = buildPersistentKeyboard('en').reply_markup.keyboard;
    const amharic = buildPersistentKeyboard('am').reply_markup.keyboard;

    expect(english).toEqual([
      ['🌐 Language', '📚 Learn'],
      ['❓ Ask a Question', '📱 Get App', '👤 My Profile'],
    ]);
    expect(amharic).toEqual([
      ['🌐 ቋንቋ', '📚 ተማር'],
      ['❓ ጥያቄ ይጠይቁ', '📱 የሞባይል መተግበሪያ ያግኙ', '👤 መገለጫዬ'],
    ]);
  });

  it('falls back to the English layout for a language with no catalog', () => {
    expect(buildPersistentKeyboard('om')).toEqual(buildPersistentKeyboard('en'));
  });

  it('shows only labels that a registered listener matches', () => {
    const patterns = [
      buttonPattern('buttons.language'),
      buttonPattern('buttons.learn'),
      buttonPattern('buttons.question'),
      buttonPattern('buttons.getApp'),
      buttonPattern('buttons.profile'),
    ];

    SUPPORTED_LOCALES.forEach(code => {
      buildPersistentKeyboard(code)
        .reply_markup.keyboard.flat()
        .forEach(label => {
          expect(patterns.some(pattern => pattern.test(label))).toBe(true);
        });
    });
  });
});
