/**
 * Temporary end-to-end check: drives the real handlers with synthetic Telegram updates
 * and a stubbed API, asserting the English flow is unchanged and that switching the
 * language changes every visible surface.
 */
import { Telegraf } from 'telegraf';

const API_LANGUAGES = [
  { code: 'am', name: 'Amharic' },
  { code: 'en', name: 'English' },
  { code: 'om', name: 'Afaan Oromo' },
];

const CATEGORIES = [
  { id: '11111111-1111-1111-1111-111111111111', slug: 'nutrition', name: 'Nutrition' },
  { id: '22222222-2222-2222-2222-222222222222', slug: 'maternal', name: 'Maternal Health' },
];

let currentUser = { telegramChatId: '555', langCode: 'en' };

globalThis.fetch = async (url, options = {}) => {
  const path = new URL(url).pathname;
  const method = options.method ?? 'GET';
  const json = payload => new Response(JSON.stringify(payload), { status: 200 });

  if (path === '/health') return json({ status: 'healthy' });
  if (path === '/api/v1/languages') return json({ success: true, data: API_LANGUAGES });
  if (path === '/api/v1/users/register' && method === 'POST') {
    const { langCode } = JSON.parse(options.body);
    currentUser = { telegramChatId: '555', langCode };
    return json({ success: true, data: currentUser });
  }
  if (path === '/api/v1/users/555/profile') return json({ success: true, data: currentUser });
  if (path === '/api/v1/categories') return json({ success: true, data: CATEGORIES });
  if (path === '/api/v1/content/published') return json({ success: true, data: [] });
  return json({ error: { message: `unhandled ${path}`, code: 'NOT_FOUND' } }, { status: 404 });
};

const { registerStartHandler } = await import('./src/handlers/start.js');
const { registerLanguageHandlers, showLanguageMenu } = await import('./src/handlers/language.js');
const { registerContentHandlers } = await import('./src/handlers/content.js');
const { registerQuestionHandlers } = await import('./src/handlers/question.js');
const { registerAssistanceHandlers } = await import('./src/handlers/assistance.js');
const { registerProfileHandlers } = await import('./src/handlers/profile.js');
const { default: userContext } = await import('./src/middleware/userContext.js');
const { default: config } = await import('./src/config.js');
const { t } = await import('./src/i18n/index.js');

const DISCLAIMER = config.healthDisclaimer;

const bot = new Telegraf('test-token');
const sent = [];

// Telegraf 4.16 builds a fresh Telegram client per update (telegraf.js:228), so the
// prototype has to be patched rather than a single instance.
bot.telegram.constructor.prototype.callApi = async (method, payload) => {
  sent.push({ method, payload });
  if (method === 'getMe') {
    return { id: 1, is_bot: true, first_name: 'Test', username: 'test_bot' };
  }
  return { message_id: sent.length, date: 0 };
};

bot.use(userContext);
registerStartHandler(bot, { showLanguageMenu });
registerLanguageHandlers(bot);
registerContentHandlers(bot);
registerQuestionHandlers(bot, { healthDisclaimer: config.healthDisclaimer });
registerAssistanceHandlers(bot);
registerProfileHandlers(bot);

let updateId = 0;
const CHAT = { id: 555, type: 'private' };
const FROM = { id: 555, is_bot: false, first_name: 'Tester' };
const stamp = () => Math.floor(Date.now() / 1000);

async function sendText(text) {
  const message = { message_id: ++updateId, from: FROM, chat: CHAT, date: stamp(), text };
  if (text.startsWith('/')) {
    message.entities = [
      { type: 'bot_command', offset: 0, length: text.split(' ')[0].length },
    ];
  }
  await bot.handleUpdate({ update_id: ++updateId, message });
  return drain();
}

async function pressButtonWithToast(data) {
  await bot.handleUpdate({
    update_id: ++updateId,
    callback_query: {
      id: `cb${updateId}`,
      from: FROM,
      chat_instance: 'ci',
      data,
      message: { message_id: ++updateId, from: FROM, chat: CHAT, date: stamp(), text: 'menu' },
    },
  });
  const replies = drain();
  const toasts = drainToasts();
  return { toasts, replies };
}

async function pressButton(data) {
  return (await pressButtonWithToast(data)).replies;
}

async function pressButtonResult(data) {
  return pressButtonWithToast(data);
}

/** Visible replies only: Telegraf's getMe bootstrap and callback toasts are not screens. */
function drain() {
  const out = sent.splice(0, sent.length);
  return out
    .filter(({ method }) => method === 'sendMessage' || method === 'sendPhoto')
    .map(({ method, payload }) => {
      const text = payload.caption ?? payload.text ?? '';
      const markup = payload.reply_markup ?? null;
      const rows = markup?.inline_keyboard
        ? markup.inline_keyboard.map(row => row.map(b => b.text))
        : markup?.keyboard ?? null;
      return { method, text, buttons: rows };
    });
}

/** Toast text shown on the tapped button, which appears in no message body. */
function drainToasts() {
  return sent
    .splice(0, sent.length)
    .filter(({ method }) => method === 'answerCallbackQuery')
    .map(({ payload }) => payload.text);
}

let failures = 0;
function check(label, condition, detail) {
  if (condition) {
    console.log(`  PASS  ${label}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${label}${detail ? `\n        ${JSON.stringify(detail)}` : ''}`);
  }
}

console.log('\n=== 1. /start as a brand-new English user ===');
let replies = await sendText('/start');
console.log(JSON.stringify(replies, null, 2));
const welcome = replies[0];
check('welcome caption is the original English text', welcome.text === 'Welcome to TenaLink, your Health Education Bot. Please choose your language.', welcome);
check('reply keyboard is the original English layout', JSON.stringify(welcome.buttons) === JSON.stringify([['🌐 Language / ቋንቋ', '📚 Learn'], ['❓ Ask a Question', '🆘 Request Help'], ['👤 Update Profile']]), welcome.buttons);
check('language prompt is the original bilingual text', replies[1].text === 'Please select your language:\nእባክዎ ቋንቋዎን ይምረጡ፡', replies[1]);

console.log('\n=== 2. English Learn button ===');
replies = await sendText('📚 Learn');
console.log(JSON.stringify(replies, null, 2));
check('topic list heading is English', replies[0].text.includes('<b>📚 Health Topics</b>'), replies[0].text);
check('topic list prompt is English', replies[0].text.includes('Choose a topic to read in English:'), replies[0].text);
check('topic names come from the database', replies[0].buttons[0][0] === 'Nutrition', replies[0].buttons);
check('home button is English', replies[0].buttons[2][0] === '🏠 Main Menu', replies[0].buttons);

console.log('\n=== 3. English question / assistance / main menu ===');
replies = await sendText('❓ Ask a Question');
check('disclaimer is shown and the accept button is English', replies[0].text === DISCLAIMER && JSON.stringify(replies[0].buttons) === JSON.stringify([['I understand — continue'], ['Cancel']]), replies[0]);

replies = await sendText('🆘 Request Help');
check('assistance message is the original English text', replies[0].text === ['🆘 Help and urgent health concerns', '', DISCLAIMER, '', 'For non-urgent health questions, use “❓ Ask a Question” to contact the TenaLink support team.'].join('\n'), replies[0].text);

replies = await pressButton('main_menu');
check('main menu is the original English text', replies[0].text === ['Welcome to TenaLink 👋', '', '📚 Learn — browse health topics', '🌐 Language / ቋንቋ — change your language', '❓ Ask a Question — send a health question', '🆘 Request Help — get help and emergency guidance', '👤 Update Profile — update optional profile details'].join('\n'), replies[0].text);
check('main menu reply keyboard is English', replies[0].buttons[0][0] === '🌐 Language / ቋንቋ', replies[0].buttons);

console.log('\n=== 4. Switch to Amharic (set_lang_am) ===');
const switched = await pressButtonResult('set_lang_am');
replies = switched.replies;
console.log(JSON.stringify({ toasts: switched.toasts, replies }, null, 2));
check('toast confirms in Amharic', switched.toasts[0] === 'ቋንቋው ተቀርሯል፦ Amharic', switched.toasts);
check('confirmation is in Amharic', replies[0].text === 'ቋንቋው ተቀይሯል፦ Amharic።\n\nወደ ቴናሊንክ የጤና ትምህርት ቦት ቦታ እንኳን ያስገቡ።', replies[0]);
check('reply keyboard is now Amharic', JSON.stringify(replies[0].buttons) === JSON.stringify([['🌐 ቋንቋ', '📚 ተማር'], ['❓ ጥያቄ ይጠይቁ', '🆘 እገዳ ይጠይቁ'], ['👤 መገለጫ ያሻሽሉ']]), replies[0].buttons);

console.log('\n=== 5. Amharic Learn button resolves and renders Amharic ===');
replies = await sendText('📚 ተማር');
console.log(JSON.stringify(replies, null, 2));
check('topic list heading is Amharic', replies[0].text.includes('<b>የጤና ይዘቶች</b>'), replies[0].text);
check('topic list prompt is Amharic', replies[0].text.includes('በAmharic ውስጥ የሚያኩቡትን ይዘት ይምረጡ፡'), replies[0].text);
check('home button is Amharic', replies[0].buttons[2][0] === '🏠 ዋና ማውጫ', replies[0].buttons);
check('topic names still come from the database', replies[0].buttons[0][0] === 'Nutrition', replies[0].buttons);

console.log('\n=== 6. Amharic main menu and buttons ===');
replies = await pressButton('main_menu');
check('main menu is Amharic', replies[0].text.startsWith('ወደ ቴናሊንክ በደህና መጡ 👋'), replies[0].text);
check('main menu lists Amharic labels', replies[0].text.includes('📚 ተማር — የጤና ይዘቶችን ይመልከቱ'), replies[0].text);

replies = await sendText('🆘 እገዳ ይጠይቁ');
check('assistance is Amharic', replies[0].text === ['🆘 እገዳና የአስቸኳር የጤና ጉዳኖች', '', DISCLAIMER, '', 'በአድራምነት የማይሆኑ የጤና ጥያቄዎችን ለመጠየቅ የቴናሊንክ ድጋፍ ቡድንን በ“❓ ጥያቄ ይጠይቁ” ያግኙ።'].join('\n'), replies[0].text);

replies = await sendText('❓ ጥያቄ ይጠይቁ');
check('question accept/skip buttons are Amharic', JSON.stringify(replies[0].buttons) === JSON.stringify([['ተረጋግጠሃለሁ — ቀጥል'], ['ሰርዝ']]), replies[0]);

replies = await sendText('👤 መገለጫ ያሻሽሉ');
check('profile prompt is Amharic', replies[0].text.startsWith('መገለጫዎን ማሻሽል አማራጊ ነው።'), replies[0].text);
check('profile skip/cancel buttons are Amharic', JSON.stringify(replies[0].buttons) === JSON.stringify([['ዝለል'], ['ሰርዝ']]), replies[0]);

console.log('\n=== 7. Old English labels still work after switching (stale keyboards) ===');
replies = await sendText('📚 Learn');
check('the English "Learn" label still routes after the switch', replies[0].text.includes('<b>የጤና ይዘቶች</b>'), replies[0].text);
check('and it renders in the new language, not the tapped one', replies[0].text.includes('በAmharic ውስጥ'), replies[0].text);

console.log('\n=== 8. Untranslated language falls back to English ===');
await pressButton('set_lang_om');
replies = await sendText('📚 Learn');
check('Oromo user sees English UI', replies[0].text.includes('<b>📚 Health Topics</b>'), replies[0].text);
replies = await pressButton('main_menu');
check('Oromo reply keyboard is the English one', replies[0].buttons[0][0] === '🌐 Language / ቋንቋ', replies[0].buttons);

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}`);
process.exit(failures === 0 ? 0 : 1);
