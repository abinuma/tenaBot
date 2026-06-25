const telegramBotPackage = require('node-telegram-bot-api');
const TelegramBot = telegramBotPackage.default || telegramBotPackage.TelegramBot || telegramBotPackage;
const Interaction = require('./models/Interaction');
const healthInfo = require('./data/healthInfo');

const initBot = () => {
  const token = process.env.bot_Token;
  if (!token) {
    console.error("TELEGRAM_BOT_TOKEN is not defined in .env file");
    process.exit(1);
  }
  
  const bot = new TelegramBot(token, { polling: true });

  // In-memory state: keyed by chat ID
  const userSessions = {};

  // Command: /start
  bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    userSessions[chatId] = {}; // Initialize or reset state for this chat ID
    
    const options = {
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Male', callback_data: 'gender_Male' }, { text: 'Female', callback_data: 'gender_Female' }]
        ]
      }
    };
    bot.sendMessage(chatId, "Welcome to the Simple Health Information Bot.\n\nPlease choose your gender:", options);
  });

  // Command: /help
  bot.onText(/\/help/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, "This bot provides general health information only. It is not medical advice. For severe, sudden, or worrying symptoms, contact a qualified healthcare professional or local emergency service.");
  });

  // Command: /reset
  bot.onText(/\/reset/, (msg) => {
    const chatId = msg.chat.id;
    userSessions[chatId] = {}; // Clear user data
    
    const options = {
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Male', callback_data: 'gender_Male' }, { text: 'Female', callback_data: 'gender_Female' }]
        ]
      }
    };
    bot.sendMessage(chatId, "Session reset.\n\nWelcome to the Simple Health Information Bot.\n\nPlease choose your gender:", options);
  });

  // Handle Callback Queries (Button Clicks)
  bot.on('callback_query', async (callbackQuery) => {
    const message = callbackQuery.message;
    const chatId = message.chat.id;
    const data = callbackQuery.data;

    // Initialize session if it doesn't exist
    if (!userSessions[chatId]) {
      userSessions[chatId] = {};
    }

    if (data.startsWith('gender_')) {
      const gender = data.replace('gender_', '');
      userSessions[chatId].gender = gender;

      const options = {
        reply_markup: {
          inline_keyboard: [
            [{ text: 'Parent', callback_data: 'rel_Parent' }, { text: 'Husband', callback_data: 'rel_Husband' }],
            [{ text: 'Daughter', callback_data: 'rel_Daughter' }, { text: 'Myself', callback_data: 'rel_Myself' }]
          ]
        }
      };
      bot.sendMessage(chatId, "Who is the health information for?", options);

    } else if (data.startsWith('rel_')) {
      const relationship = data.replace('rel_', '');
      userSessions[chatId].relationship = relationship;

      const options = {
        reply_markup: {
          inline_keyboard: [
            [{ text: 'Fever', callback_data: 'topic_Fever' }, { text: 'Headache', callback_data: 'topic_Headache' }],
            [{ text: 'Cough', callback_data: 'topic_Cough' }, { text: 'Stomach Pain', callback_data: 'topic_Stomach Pain' }],
            [{ text: 'Pregnancy / Women’s Health', callback_data: 'topic_Pregnancy / Women’s Health' }],
            [{ text: 'Child Health', callback_data: 'topic_Child Health' }],
            [{ text: 'Mental Wellbeing', callback_data: 'topic_Mental Wellbeing' }],
            [{ text: 'Emergency Symptoms', callback_data: 'topic_Emergency Symptoms' }]
          ]
        }
      };
      bot.sendMessage(chatId, "Choose a health topic:", options);

    } else if (data.startsWith('topic_')) {
      const topic = data.replace('topic_', '');
      const info = healthInfo[topic] || "Information not found for this topic.";
      
      // Log the completed interaction flow to MongoDB
      try {
        await Interaction.create({
          chatId: chatId,
          gender: userSessions[chatId].gender || 'Unknown',
          relationship: userSessions[chatId].relationship || 'Unknown',
          topic: topic
        });
        console.log(`Saved interaction to MongoDB: ${chatId} - ${topic}`);
      } catch (err) {
        console.error("Error saving interaction to MongoDB", err);
      }

      const options = {
        reply_markup: {
          inline_keyboard: [
            [{ text: 'Choose Another Topic', callback_data: 'action_another' }],
            [{ text: 'Start Again', callback_data: 'action_restart' }],
            [{ text: 'End Chat', callback_data: 'action_end' }]
          ]
        }
      };
      bot.sendMessage(chatId, info, options);

    } else if (data.startsWith('action_')) {
      const action = data.replace('action_', '');

      if (action === 'another') {
        const options = {
          reply_markup: {
            inline_keyboard: [
              [{ text: 'Fever', callback_data: 'topic_Fever' }, { text: 'Headache', callback_data: 'topic_Headache' }],
              [{ text: 'Cough', callback_data: 'topic_Cough' }, { text: 'Stomach Pain', callback_data: 'topic_Stomach Pain' }],
              [{ text: 'Pregnancy / Women’s Health', callback_data: 'topic_Pregnancy / Women’s Health' }],
              [{ text: 'Child Health', callback_data: 'topic_Child Health' }],
              [{ text: 'Mental Wellbeing', callback_data: 'topic_Mental Wellbeing' }],
              [{ text: 'Emergency Symptoms', callback_data: 'topic_Emergency Symptoms' }]
            ]
          }
        };
        bot.sendMessage(chatId, "Choose a health topic:", options);
        
      } else if (action === 'restart') {
        userSessions[chatId] = {}; // Clear saved user data
        const options = {
          reply_markup: {
            inline_keyboard: [
              [{ text: 'Male', callback_data: 'gender_Male' }, { text: 'Female', callback_data: 'gender_Female' }]
            ]
          }
        };
        bot.sendMessage(chatId, "Welcome to the Simple Health Information Bot.\n\nPlease choose your gender:", options);

      } else if (action === 'end') {
        bot.sendMessage(chatId, "Thank you for using the Simple Health Information Bot. Stay safe.");
      }
    }
    
    // Acknowledge the callback query to clear the loading state on the button
    bot.answerCallbackQuery(callbackQuery.id);
  });

  console.log('Telegram bot is running...');
  return bot;
};

module.exports = initBot;
