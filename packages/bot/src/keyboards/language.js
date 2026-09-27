import { Markup } from 'telegraf';
import { t } from '../i18n/index.js';
import { mainMenuCallback, setLanguageCallback } from '../utils/callbackData.js';

const BUTTONS_PER_ROW = 2;

function chunk(items, size) {
  const rows = [];
  for (let index = 0; index < items.length; index += size) {
    rows.push(items.slice(index, index + size));
  }
  return rows;
}

/**
 * Language names come from the database (`Language.name`) and are deliberately not
 * translated here; only the surrounding chrome is localized.
 */
export function buildLanguageKeyboard(languages, langCode) {
  const rows = chunk(languages, BUTTONS_PER_ROW).map(row =>
    row.map(language => Markup.button.callback(language.name, setLanguageCallback(language.code)))
  );
  rows.push([Markup.button.callback(t(langCode, 'buttons.home'), mainMenuCallback())]);
  return Markup.inlineKeyboard(rows);
}

export default buildLanguageKeyboard;
