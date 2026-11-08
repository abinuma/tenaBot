import { Markup } from 'telegraf';
import { t } from '../i18n/index.js';
import { mainMenuCallback, setLanguageCallback } from '../utils/callbackData.js';
import { getLanguageOptionLabel } from '../data/staticTexts.js';

const BUTTONS_PER_ROW = 2;

function chunk(items, size) {
  const rows = [];
  for (let index = 0; index < items.length; index += size) {
    rows.push(items.slice(index, index + size));
  }
  return rows;
}

/**
 * Language option names are maintained with the bot's other static text, by selected
 * interface language. New configured languages need labels added to that data.
 */
export function buildLanguageKeyboard(languages, langCode, { includeHome = true } = {}) {
  const rows = chunk(languages, BUTTONS_PER_ROW).map(row =>
    row.map(language => Markup.button.callback(
      getLanguageOptionLabel(langCode, language.code, language.name),
      setLanguageCallback(language.code)
    ))
  );
  if (includeHome) {
    rows.push([Markup.button.callback(t(langCode, 'buttons.home'), mainMenuCallback())]);
  }
  return Markup.inlineKeyboard(rows);
}

export default buildLanguageKeyboard;
