import { Markup } from 'telegraf';
import { t } from '../i18n/index.js';
import config from '../config.js';

/**
 * The reply keyboard is built per language: Telegram sends back the exact label the user
 * taps, so the keyboard a user sees and the text the bot matches always have to agree.
 * Listeners match every shipped spelling through `buttonPattern()`.
 */
export function buildPersistentKeyboard(langCode) {
  const rows = [
    [t(langCode, 'buttons.language'), t(langCode, 'buttons.learn')],
    [t(langCode, 'buttons.question'), t(langCode, 'buttons.assistance')],
    [t(langCode, 'buttons.getApp')],
    [t(langCode, 'buttons.profile')],
  ];
  if (config.enableDevUserReset) rows.push([t(langCode, 'buttons.devReset')]);
  return Markup.keyboard([
    ...rows,
  ]).resize();
}

export default buildPersistentKeyboard;
