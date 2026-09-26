import { Markup } from 'telegraf';
import { BUTTON } from '../utils/constants.js';
import { mainMenuCallback, setLanguageCallback } from '../utils/callbackData.js';

const BUTTONS_PER_ROW = 2;

function chunk(items, size) {
  const rows = [];
  for (let index = 0; index < items.length; index += size) {
    rows.push(items.slice(index, index + size));
  }
  return rows;
}

export function buildLanguageKeyboard(languages) {
  const rows = chunk(languages, BUTTONS_PER_ROW).map(row =>
    row.map(language => Markup.button.callback(language.name, setLanguageCallback(language.code)))
  );
  rows.push([Markup.button.callback(BUTTON.home, mainMenuCallback())]);
  return Markup.inlineKeyboard(rows);
}

export default buildLanguageKeyboard;
