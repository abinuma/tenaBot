import { Telegraf } from 'telegraf';
import config from './config.js';
import apiClient from './apiClient.js';
import userContext from './middleware/userContext.js';
import { friendlyErrorHandler } from './middleware/errorHandler.js';
import registerStartHandler from './handlers/start.js';
import { registerLanguageHandlers, showLanguageMenu } from './handlers/language.js';
import { registerContentHandlers } from './handlers/content.js';
import { registerQuestionHandlers } from './handlers/question.js';
import { registerAssistanceHandlers } from './handlers/assistance.js';
import { registerProfileHandlers } from './handlers/profile.js';

const bot = new Telegraf(config.telegramBotToken);

bot.use(userContext);
registerStartHandler(bot, { showLanguageMenu });
registerLanguageHandlers(bot);
registerContentHandlers(bot);
registerQuestionHandlers(bot, { healthDisclaimer: config.healthDisclaimer });
registerAssistanceHandlers(bot);
registerProfileHandlers(bot);

bot.catch(friendlyErrorHandler);

let stopping = false;

function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  console.info(`Stopping TenaLink bot (${signal}).`);

  try {
    bot.stop(signal);
  } catch (error) {
    console.warn('Bot was not running, nothing to stop:', error?.message ?? error);
  }

  process.exit(0);
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

const apiHealthy = await apiClient.health();
if (apiHealthy) {
  console.info('TenaLink API health check passed.');
} else {
  console.warn('TenaLink API is unavailable; the bot will start and API-backed actions may fail.');
}

try {
  await bot.launch();
  console.info('TenaLink Health Education Bot started successfully.');
} catch (error) {
  console.error('Failed to start the bot:', error);
  process.exitCode = 1;
}
