import { Telegraf, Markup } from 'telegraf';
import dotenv from 'dotenv';
import healthContent from './data/healthInfo.js';

dotenv.config();

const LANGUAGES = {
  en: 'English',
  am: 'አማርኛ',
  om: 'Afaan Oromo',
  sid: 'Sidama',
  ti: 'Tigrigna',
  kam: 'Kambatissa',
  wol: 'Wolaita',
};

const TOPIC_KEYS = [
  'menstrualCycle',
  'familyPlanning',
  'maternalHealth',
  'reproductiveHealth',
  'products',
];

const userLanguages = {};

function getUserLang(ctx) {
  const chatId = ctx.chat?.id || ctx.from?.id;
  return userLanguages[chatId] || 'en';
}

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN);

// Persistent keyboard underneath text input
const persistentKeyboard = Markup.keyboard([['🌐 Language / ቋንቋ', '📚 Learn']]).resize();

bot.start(async ctx => {
  try {
    await ctx.replyWithPhoto(
      { source: './assets/tena.jpg' },
      {
        caption: 'Welcome to TenaLink, your Health Education Bot.',
        ...persistentKeyboard,
      }
    );
  } catch {
    // Fallback if image fails
    await ctx.reply('Welcome to TenaLink, your Health Education Bot.', persistentKeyboard);
  }
});

// Handlers for persistent keyboard buttons
bot.hears('🌐 Language / ቋንቋ', ctx => showLanguageMenu(ctx));
bot.hears('📚 Learn', ctx => showLearnMenu(ctx));

// Function to show language menu
function showLanguageMenu(ctx) {
  const buttons = Object.entries(LANGUAGES).map(([code, name]) => [
    Markup.button.callback(name, `set_lang_${code}`),
  ]);
  // Use inline buttons for language options
  return ctx.reply(
    'Please select your language:\nእባክዎ ቋንቋዎን ይምረጡ፡',
    Markup.inlineKeyboard(buttons)
  );
}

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
bot.action('lang_menu', ctx => {
  ctx.answerCbQuery().catch(() => {});
  showLanguageMenu(ctx);
});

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

bot.action(/^set_lang_(.+)$/, ctx => {
  const langCode = ctx.match[1];
  const chatId = ctx.chat?.id || ctx.from?.id;
  userLanguages[chatId] = langCode;

  ctx.answerCbQuery(`Language set to ${LANGUAGES[langCode]}`).catch(() => {});
  ctx.reply(
    `Language changed to ${LANGUAGES[langCode]}.\n\nWelcome to TenaLink Health Education Bot.`,
    persistentKeyboard
  );
});

bot.action(/^topic_(.+)$/, ctx => {
  const topicKey = ctx.match[1];
  const lang = getUserLang(ctx);

  ctx.answerCbQuery().catch(() => {});

  if (lang !== 'en' && lang !== 'am') {
    const topicNameEn = healthContent['en'][topicKey].title;
    const langName = LANGUAGES[lang];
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

bot
  .launch()
  .then(() => {
    console.log('TenaLink Health Education Bot started successfully.');
  })
  .catch(err => {
    console.error('Failed to start the bot:', err);
  });

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
