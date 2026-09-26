export function registerStartHandler(bot, { persistentKeyboard, showLanguageMenu }) {
  bot.start(async ctx => {
    const languageKeyboard = await showLanguageMenu(ctx, false);
    const welcome = 'Welcome to TenaLink, your Health Education Bot. Please choose your language.';

    try {
      await ctx.replyWithPhoto(
        { source: './assets/tena.jpg' },
        { caption: welcome, ...persistentKeyboard }
      );
    } catch {
      await ctx.reply(welcome, persistentKeyboard);
    }

    await ctx.reply(
      'Please select your language:\nእባክዎ ቋንቋዎን ይምረጡ፡',
      languageKeyboard
    );
  });
}

export default registerStartHandler;
