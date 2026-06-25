require('dotenv').config();
const telegramBotPackage = require('node-telegram-bot-api');
const TelegramBot = telegramBotPackage.default || telegramBotPackage.TelegramBot || telegramBotPackage;

// Initialize Telegram Bot
const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error("TELEGRAM_BOT_TOKEN is not defined in .env file");
  process.exit(1);
}
const bot = new TelegramBot(token, { polling: true });

// Handle polling errors gracefully to prevent non-stop console spam during network drops
let lastErrorTime = 0;
bot.on('polling_error', (error) => {
  const now = Date.now();
  if (now - lastErrorTime > 10000) { // Log once every 10 seconds max
    console.warn(`⚠️ [Polling Warning] Connection to Telegram failed. (Checking connection...): ${error.message || error}`);
    lastErrorTime = now;
  }
});

// In-memory state: keyed by chat ID to store user's selected language
// Default language is 'English' if not set
const userLanguages = {};

// Brand Logo URL placeholder
const BRAND_LOGO_URL = 'https://placehold.co/600x200/png?text=Health+Education+Logo';

// Dictionary for translations and content
const content = {
  English: {
    welcomeText: "Welcome to the Health Education Bot!",
    btnLanguage: "Language/ቋንቋ",
    btnLearn: "Learn",
    btnBack: "⬅️ Back to List",
    btnCancel: "❌ Close Menu",
    chooseLanguage: "Please select your preferred language:",
    chooseTopic: "Choose a topic to learn about:",
    unknownCommand: "Sorry, I didn't understand that. Please send /start or use the menu below to begin.",
    topics: {
      'Products': {
        title: "Products",
        text: "Health products can help you maintain your wellbeing. Always use products approved by health professionals and read instructions carefully.",
        video: "https://youtu.be/QX8U-L0um7g?si=kPdjCe1i11mEZSP3"
      },
      'Family Planning': {
        title: "Family Planning",
        text: "Family planning allows people to attain their desired number of children and determine the spacing of pregnancies. It involves the use of modern contraceptive methods.",
        video: "https://youtu.be/cU_oei1vhnU?si=NPJlA7NCg-Kk-nyh"
      },
      'Maternal Health': {
        title: "Maternal Health",
        text: "Maternal health refers to the health of women during pregnancy, childbirth, and the postnatal period. Regular check-ups are essential for a safe pregnancy.",
        video: "" // No video provided in instructions
      },
      'Reproductive Health': {
        title: "Reproductive Health",
        text: "Reproductive health is a state of complete physical, mental and social well-being in all matters relating to the reproductive system.",
        video: "https://youtu.be/qfkp01pU2Hw?si=am46oMKbgyb2eA5Y"
      },
      'Menstrual Cycle': {
        title: "Menstrual Cycle",
        text: "The menstrual cycle is the monthly series of changes a woman's body goes through in preparation for the possibility of pregnancy. Tracking it helps monitor your health.",
        video: "https://youtu.be/h36poEtEbi4?si=7gulDukTET-cpTOk"
      }
    }
  },
  // Placeholders for other languages (using English as fallback for now)
  Amharic: { welcomeText: "እንኳን ወደ ጤና ትምህርት ቦት በደህና መጡ (Welcome)!", btnLanguage: "Language/ቋንቋ", btnLearn: "Learn", btnBack: "⬅️ Back to List", btnCancel: "❌ Close Menu", chooseLanguage: "እባክዎ ቋንቋ ይምረጡ / Please select your preferred language:", chooseTopic: "የመማሪያ ርዕስ ይምረጡ / Choose a topic to learn about:", unknownCommand: "ይቅርታ፣ አልገባኝም። እባክዎ /start ይላኩ ወይም ከታች ያለውን ማውጫ ይጠቀሙ።" },
  AfaanOromo: { welcomeText: "Baga gara Bot Barnoota Fayyaa Nagaan Dhuftan!", btnLanguage: "Language/ቋንቋ", btnLearn: "Learn", btnBack: "⬅️ Back to List", btnCancel: "❌ Close Menu", chooseLanguage: "Maaloo afaan keessan filadha / Please select your preferred language:", chooseTopic: "Mata duree barachuu barbaaddan filadhaa:", unknownCommand: "Dhiifama, naaf hin galle. Maaloo /start barreessaa ykn filannoo gadii fayyadamaa." },
  Sidama: { welcomeText: "Fayyaa Hundaaf Bot Keennaan Nagaan Dhuftin!", btnLanguage: "Language/ቋንቋ", btnLearn: "Learn", btnBack: "⬅️ Back to List", btnCancel: "❌ Close Menu", chooseLanguage: "Afaan doori / Please select your preferred language:", chooseTopic: "Mata duree doori:", unknownCommand: "Hafono, diwongeenna. Maaloo /start doori." },
  Tigrigna: { welcomeText: "እንኳዕ ናብ ጤና ትምህርቲ ቦት ብደሓን መጻእኹም!", btnLanguage: "Language/ቋንቋ", btnLearn: "Learn", btnBack: "⬅️ Back to List", btnCancel: "❌ Close Menu", chooseLanguage: "ቋንቋ ይምረጡ / Please select your preferred language:", chooseTopic: "ርእሲ ይምረጡ:", unknownCommand: "ይቅሬታ፣ ኣይተረድኣንን። በጃኹም /start ጽሓፉ።" },
  Kambatissa: { welcomeText: "Kambata Health Education Bot kean ha'mma!", btnLanguage: "Language/ቋንቋ", btnLearn: "Learn", btnBack: "⬅️ Back to List", btnCancel: "❌ Close Menu", chooseLanguage: "Afaan doori / Please select your preferred language:", chooseTopic: "Rasssa doori:", unknownCommand: "Hafano. Maaloo /start doori." },
  Wolaita: { welcomeText: "Wolaita Health Education Bot-kko Saro yi'ite!", btnLanguage: "Language/ቋንቋ", btnLearn: "Learn", btnBack: "⬅️ Back to List", btnCancel: "❌ Close Menu", chooseLanguage: "Dooreettidda afaana / Please select your preferred language:", chooseTopic: "Huuphe yohu doora:", unknownCommand: "Ato. Maaloo /start doora." }
};

// Helper function to get text based on user language
const getText = (chatId) => {
  const lang = userLanguages[chatId] || 'English';
  return content[lang] || content['English'];
};

// Helper function to send the main menu using reply_markup with static keyboard
const sendMainMenu = (chatId, sendPhoto = true) => {
  const langData = getText(chatId);
  const options = {
    reply_markup: {
      keyboard: [
        [{ text: langData.btnLanguage }, { text: langData.btnLearn }]
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  };

  if (sendPhoto) {
    bot.sendPhoto(chatId, BRAND_LOGO_URL, {
      caption: langData.welcomeText,
      reply_markup: options.reply_markup
    }).catch(err => {
      // Fallback if photo fails
      bot.sendMessage(chatId, langData.welcomeText, options);
    });
  } else {
    bot.sendMessage(chatId, langData.welcomeText, options);
  }
};

// Handle /start command
bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  if (!userLanguages[chatId]) {
    userLanguages[chatId] = 'English';
  }
  sendMainMenu(chatId, true);
});

// Handle text messages (intercept reply keyboard options or unknown inputs)
bot.on('message', (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text;
  
  if (!text) return;
  if (text.startsWith('/')) return; // handled by bot.onText

  if (!userLanguages[chatId]) {
    userLanguages[chatId] = 'English';
  }

  const langData = getText(chatId);

  // Check if text matches "Language/ቋንቋ" in any translation
  const isLanguageBtn = Object.values(content).some(lang => lang.btnLanguage === text);
  // Check if text matches "Learn" in any translation
  const isLearnBtn = Object.values(content).some(lang => lang.btnLearn === text);

  if (isLanguageBtn) {
    const options = {
      reply_markup: {
        inline_keyboard: [
          [{ text: 'English', callback_data: 'lang_English' }, { text: 'Amharic', callback_data: 'lang_Amharic' }],
          [{ text: 'Afaan Oromo', callback_data: 'lang_AfaanOromo' }, { text: 'Sidama', callback_data: 'lang_Sidama' }],
          [{ text: 'Tigrigna', callback_data: 'lang_Tigrigna' }, { text: 'Kambatissa', callback_data: 'lang_Kambatissa' }],
          [{ text: 'Wolaita', callback_data: 'lang_Wolaita' }],
          [{ text: langData.btnCancel, callback_data: 'menu_main' }]
        ]
      }
    };
    bot.sendMessage(chatId, langData.chooseLanguage, options);
    return;
  }

  if (isLearnBtn) {
    const options = {
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Products', callback_data: 'topic_Products' }],
          [{ text: 'Family Planning', callback_data: 'topic_Family Planning' }],
          [{ text: 'Maternal Health', callback_data: 'topic_Maternal Health' }],
          [{ text: 'Reproductive Health', callback_data: 'topic_Reproductive Health' }],
          [{ text: 'Menstrual Cycle', callback_data: 'topic_Menstrual Cycle' }],
          [{ text: langData.btnCancel, callback_data: 'menu_main' }]
        ]
      }
    };
    bot.sendMessage(chatId, langData.chooseTopic, options);
    return;
  }

  // Handle completely unknown input
  bot.sendMessage(chatId, langData.unknownCommand);
});

// Handle Callback Queries (Inline Button Clicks)
bot.on('callback_query', (callbackQuery) => {
  const message = callbackQuery.message;
  const chatId = message.chat.id;
  const data = callbackQuery.data;
  
  if (!userLanguages[chatId]) {
    userLanguages[chatId] = 'English';
  }

  const langData = getText(chatId);

  // 1. User sets their language
  if (data.startsWith('lang_')) {
    const selectedLang = data.replace('lang_', '');
    userLanguages[chatId] = selectedLang;
    
    // Clean up the inline language selection menu
    bot.deleteMessage(chatId, message.message_id).catch(() => {});
    
    // Send a message to refresh the static keyboard to the newly selected language
    const updatedLangData = getText(chatId);
    bot.sendMessage(chatId, `🌐 Language set to: ${selectedLang}`, {
      reply_markup: {
        keyboard: [
          [{ text: updatedLangData.btnLanguage }, { text: updatedLangData.btnLearn }]
        ],
        resize_keyboard: true,
        one_time_keyboard: false
      }
    });

  // 2. User selects a health topic
  } else if (data.startsWith('topic_')) {
    const topicKey = data.replace('topic_', '');
    const topicContent = content['English'].topics[topicKey]; 
    
    if (topicContent) {
      // Create message content
      let responseText = `*${topicContent.title}*\n\n${topicContent.text}`;
      if (topicContent.video) {
        responseText += `\n\n📺 Watch video: ${topicContent.video}`;
      }

      bot.sendMessage(chatId, responseText, {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [{ text: langData.btnBack, callback_data: 'menu_learn_back' }]
          ]
        }
      });
    }

  // 3. User closes/cancels inline menus
  } else if (data === 'menu_main') {
    bot.deleteMessage(chatId, message.message_id).catch(() => {});

  // 4. Back to the health topics list from details screen
  } else if (data === 'menu_learn_back') {
    bot.deleteMessage(chatId, message.message_id).catch(() => {});
    
    const options = {
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Products', callback_data: 'topic_Products' }],
          [{ text: 'Family Planning', callback_data: 'topic_Family Planning' }],
          [{ text: 'Maternal Health', callback_data: 'topic_Maternal Health' }],
          [{ text: 'Reproductive Health', callback_data: 'topic_Reproductive Health' }],
          [{ text: 'Menstrual Cycle', callback_data: 'topic_Menstrual Cycle' }],
          [{ text: langData.btnCancel, callback_data: 'menu_main' }]
        ]
      }
    };
    bot.sendMessage(chatId, langData.chooseTopic, options);
  }
  
  bot.answerCallbackQuery(callbackQuery.id);
});

console.log('Health Education Bot is running in single-file mode with reply keyboard...');
