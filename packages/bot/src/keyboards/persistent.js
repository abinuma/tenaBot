import { Markup } from 'telegraf';
import { BUTTON } from '../utils/constants.js';

export const persistentKeyboard = Markup.keyboard([[BUTTON.language, BUTTON.learn]]).resize();

export default persistentKeyboard;
