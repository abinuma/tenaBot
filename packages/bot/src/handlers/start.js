import persistentKeyboard from '../keyboards/persistent.js';
import { WELCOME_IMAGE_PATH } from '../utils/constants.js';
import { replySafely } from '../middleware/errorHandler.js';

const WELCOME_TEXT = 'Welcome to TenaLink, your Health Education Bot. Please choose your language.';

export function registerStartHandler(bot, { showLanguageMenu }) {
  bot.start(async ctx => {
    try {
      await ctx.replyWithPhoto(WELCOME_IMAGE_PATH, {
        caption: WELCOME_TEXT,
        ...persistentKeyboard,
      });
    } catch (error) {
      console.warn('Could not send the welcome image:', error?.message ?? error);
      await replySafely(ctx, WELCOME_TEXT, persistentKeyboard);
    }

    // The welcome must not depend on the API: an outage is reported by the language
    // menu itself, and the user can retry from the keyboard below.
    try {
      await showLanguageMenu(ctx);
    } catch (error) {
      console.error('Could not show the language menu:', error);
      await replySafely(
        ctx,
        'The language list is unavailable right now. Please try again in a moment. 🙏'
      );
    }
  });
}

export default registerStartHandler;
