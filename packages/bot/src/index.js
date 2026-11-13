import http from 'node:http';
import { Telegraf } from 'telegraf';
import config from './config.js';
import apiClient from './apiClient.js';
import userContext from './middleware/userContext.js';
import { friendlyErrorHandler } from './middleware/errorHandler.js';
import registerStartHandler from './handlers/start.js';
import { registerLanguageHandlers, showLanguageMenu } from './handlers/language.js';
import { registerContentHandlers } from './handlers/content.js';
import { registerQuestionHandlers } from './handlers/question.js';
import { registerAppDownloadHandler } from './handlers/appDownload.js';
import { registerDevResetHandler, registerProfileHandlers, startProfileSetup } from './handlers/profile.js';
import { createLogger } from './utils/logger.js';
import { buildPersistentKeyboard } from './keyboards/persistent.js';
import { getRootWelcomeText } from './data/staticTexts.js';
import { DEFAULT_LANGUAGE } from './utils/constants.js';

const log = createLogger('runtime');

const bot = new Telegraf(config.telegramBotToken);

bot.use(userContext);
registerDevResetHandler(bot, { showLanguageMenu });
registerProfileHandlers(bot);
registerStartHandler(bot, { showLanguageMenu });
registerLanguageHandlers(bot, { onboardingLanguageSelected: continueFirstTimeSetup });
registerContentHandlers(bot);
registerQuestionHandlers(bot);
registerAppDownloadHandler(bot);

bot.catch(friendlyErrorHandler);

async function continueFirstTimeSetup(ctx) {
  const langCode = ctx.state.user?.langCode ?? DEFAULT_LANGUAGE;
  if (langCode !== DEFAULT_LANGUAGE) {
    const welcomeText = getRootWelcomeText(langCode, ctx.state.user?.profile?.gender);
    const keyboard = buildPersistentKeyboard(langCode);
    await ctx.reply(welcomeText, keyboard);
  }
  return startProfileSetup(ctx);
}

let stopping = false;

const port = process.env.PORT || 10000;
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('TenaLink Bot is running\n');
});

server.listen(port, () => {
  log.info({ port }, 'Health check server listening');
});

function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  log.info({ signal }, 'Stopping TenaLink bot');

  try {
    server.close();
  } catch (_) {}

  try {
    bot.stop(signal);
  } catch (error) {
    log.warn({ err: error }, 'Bot was not running when shutdown was requested');
  }
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

const apiStatus = await apiClient.healthDetails();
if (apiStatus.healthy) {
  log.info('TenaLink API health check passed');
} else {
  log.warn(
    { code: apiStatus.code, requestId: apiStatus.requestId },
    apiStatus.message
      ? `TenaLink API health check failed: ${apiStatus.message}`
      : 'TenaLink API health check failed; bot will start and API-backed actions may fail'
  );
}

try {
  await bot.launch();
  log.info('TenaLink Health Education Bot started successfully');
} catch (error) {
  log.fatal({ err: error }, 'Failed to start the bot');
  process.exitCode = 1;
}