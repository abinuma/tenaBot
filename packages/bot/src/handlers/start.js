import persistentKeyboard from '../keyboards/persistent.js';
import { WELCOME_IMAGE_PATH } from '../utils/constants.js';
import { replySafely } from '../middleware/errorHandler.js';
import { createLogger } from '../utils/logger.js';

import { updateChatSession } from '../session/chatSession.js';

const log = createLogger('start');

const WELCOME_TEXT = 'Welcome to TenaLink, your Health Education Bot. Please choose your language.';

export function registerStartHandler(bot, { showLanguageMenu }) {
  bot.start(async ctx => {
    updateChatSession(ctx.chat?.id, { botFlow: null, profileDraft: null });
    try {
      await ctx.replyWithPhoto(WELCOME_IMAGE_PATH, {
        caption: WELCOME_TEXT,
        ...persistentKeyboard,
      });
    } catch (error) {
      log.warn({ err: error }, 'Could not send the welcome image');
      await replySafely(ctx, WELCOME_TEXT, persistentKeyboard);
    }

    // The welcome must not depend on the API: an outage is reported by the language
    // menu itself, and the user can retry from the keyboard below.
    try {
      await showLanguageMenu(ctx);
    } catch (error) {
      log.error({ err: error }, 'Could not show the language menu');
      await replySafely(
        ctx,
        'The language list is unavailable right now. Please try again in a moment. 🙏'
      );
    }
  });
}

export default registerStartHandler;
