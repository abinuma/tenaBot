import { Markup } from 'telegraf';
import { BUTTON } from '../utils/constants.js';

export const persistentKeyboard = Markup.keyboard([
  [BUTTON.language, BUTTON.learn],
  [BUTTON.question, BUTTON.assistance],
  [BUTTON.profile],
]).resize();

export default persistentKeyboard;
