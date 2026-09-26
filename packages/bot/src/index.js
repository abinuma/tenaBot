import { Telegraf, Markup } from 'telegraf';
import config from './config.js';
import apiClient from './apiClient.js';
import userContext from './middleware/userContext.js';
import healthContent from './data/healthInfo.js';
import registerStartHandler from './handlers/start.js';
import { registerLanguageHandlers, showLanguageMenu } from './handlers/language.js';

const TOPIC_KEYS = [
  'menstrualCycle',
  'familyPlanning',
  'maternalHealth',
  'reproductiveHealth',
  'products',
];

function getUserLang(ctx) {
  return ctx.state.user?.langCode || 'en';
}

const bot = new Telegraf(config.telegramBotToken);

// Persistent keyboard underneath text input
const persistentKeyboard = Markup.keyboard([['🌐 Language / ቋንቋ', '📚 Learn']]).resize();

bot.use(userContext);
registerStartHandler(bot, { persistentKeyboard, showLanguageMenu });
registerLanguageHandlers(bot, { persistentKeyboard });
bot.hears('📚 Learn', ctx => showLearnMenu(ctx));

// Function to show learn menu
function showLearnMenu(ctx) {
  const lang = getUserLang(ctx);
  const isSupported = lang === 'en' || lang === 'am';
  const contentLang = isSupported ? lang : 'en';

  const buttons = TOPIC_KEYS.map(key => {
    const title = healthContent[contentLang]?.[key]?.title || healthContent['en'][key].title;
    return [Markup.button.callback(title, `topic_${key}`)];
  });

  return ctx.reply('Please select a topic:', Markup.inlineKeyboard(buttons));
}

// Inline callbacks for backwards compatibility and menu navigation
bot.action('learn', ctx => {
  ctx.answerCbQuery().catch(() => {});
  showLearnMenu(ctx);
});

bot.action('main_menu', ctx => {
  ctx.answerCbQuery().catch(() => {});
  ctx.reply(
    'Welcome back to TenaLink main menu. Please use the buttons below.',
    persistentKeyboard
  );
});

bot.action(/^topic_(.+)$/, ctx => {
  const topicKey = ctx.match[1];
  const lang = getUserLang(ctx);

  ctx.answerCbQuery().catch(() => {});

  if (lang !== 'en' && lang !== 'am') {
    const topicNameEn = healthContent['en'][topicKey].title;
    const langName = lang;
    ctx.reply(
      `Content under ${topicNameEn} is coming soon in ${langName}.`,
      Markup.inlineKeyboard([
        [
          Markup.button.callback('⬅ Back', 'learn'),
          Markup.button.callback('🏠 Main Menu', 'main_menu'),
        ],
      ])
    );
    return;
  }

  const topicData = healthContent[lang][topicKey];
  const buttons = topicData.subtopics.map((sub, index) => {
    return [Markup.button.callback(sub.title, `subtopic_${topicKey}_${index}`)];
  });

  buttons.push([
    Markup.button.callback('⬅ Back', 'learn'),
    Markup.button.callback('🏠 Main Menu', 'main_menu'),
  ]);
  ctx.reply(`📚 ${topicData.title}\n\nPlease select a subtopic:`, Markup.inlineKeyboard(buttons));
});

bot.action(/^subtopic_(.+)_(.+)$/, ctx => {
  const topicKey = ctx.match[1];
  const subIndex = parseInt(ctx.match[2]);
  const lang = getUserLang(ctx);

  ctx.answerCbQuery().catch(() => {});

  if (lang !== 'en' && lang !== 'am') {
    return;
  }

  const topicData = healthContent[lang][topicKey];
  const subtopic = topicData.subtopics[subIndex];

  const buttons = [
    [Markup.button.url('▶ Watch Video', subtopic.videoUrl)],
    [
      Markup.button.callback('⬅ Back', `topic_${topicKey}`),
      Markup.button.callback('🏠 Main Menu', 'main_menu'),
    ],
  ];

  const messageText = `*${subtopic.title}*\n\n${subtopic.description}`;

  ctx.replyWithMarkdown(messageText, Markup.inlineKeyboard(buttons));
});

bot.catch((err, ctx) => {
  console.error(`Ooops, encountered an error for ${ctx.updateType}`, err);
});

let stopping = false;

async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  console.info(`Stopping TenaLink bot (${signal}).`);
  bot.stop(signal);
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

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
