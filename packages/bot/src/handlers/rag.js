import { Markup } from 'telegraf';
import apiClient from '../apiClient.js';
import { updateCachedUser } from '../middleware/userContext.js';
import { askRag, isRagConfigured } from '../ragClient.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { getChatSession, resolveChatLanguage, updateChatSession } from '../session/chatSession.js';
import { createLogger } from '../utils/logger.js';
import { getAppDownloadText } from '../data/staticTexts.js';
import { appDownloadCallback } from '../utils/callbackData.js';

const log = createLogger('rag-handler');

// Only the 5 RAG-supported languages route free-text queries to RAG.
// Other languages remain on the tree-browsing flow.
export const RAG_SUPPORTED_LANGUAGES = new Set(['en', 'am', 'om', 'or', 'ti', 'so']);
const MAX_PRIOR_TURNS = 6;
const TELEGRAM_MAX_LENGTH = 4096;

export const RAG_BROWSE_TREE = 'rag_browse_tree';
const DOMAIN_CLINICAL = 'rag_domain_clinical';
const DOMAIN_RELIGION = 'rag_domain_religion';
const RELIGION_CHOICE_PATTERN = /^rag_religion_(catholic|muslim|protestant)$/;

const RAG_RELIGION_OPTIONS = Object.freeze([
  ['catholic', { en: 'Catholic', am: 'ካቶሊክ', om: 'Kaatolikii', ti: 'ካቶሊክ', so: 'Katoolik' }],
  ['muslim', { en: 'Muslim/Islam', am: 'ሙስሊም/እስልምና', om: 'Musliimaa/Islaamaa', ti: 'ሙስሊም/እስልምና', so: 'Muslim/Islaam' }],
  ['protestant', { en: 'Protestant', am: 'ፕሮቴስታንት', om: 'Protestantii', ti: 'ፕሮቴስታንት', so: 'Protestant' }],
]);

const RAG_TEXTS = Object.freeze({
  en: {
    clinical: 'Clinical',
    religious: 'Religious',
    prompt: 'Select a context:',
    questionPrompt: 'You can ask me any health question directly by typing below.',
    religiousQuestionPrompt: 'You can ask me a religious health question directly by typing below.',
    religionPrompt: 'Please choose your religious tradition:',
    languageSet: name => `Language set to ${name}.`,
    switch: target => `Try ${target}. If it persists, ask our professionals using the Question button below.`,
    noAnswer: 'I could not find an answer right now.',
    serviceDisabled: 'The Q&A service is currently unavailable. Please try again later.',
    serviceError: 'Sorry, I could not process your question. Please try again later.',
    appCta: 'For more information use our app:',
  },
  am: {
    clinical: 'ክሊኒካዊ',
    religious: 'ሃይማኖታዊ',
    prompt: 'እባክዎ አውድ ይምረጡ፦',
    questionPrompt: 'የጤና ጥያቄዎን ከታች በመጻፍ መጠየቅ ይችላሉ።',
    religiousQuestionPrompt: 'ከሃይማኖት እና ጤና ጋር የተያያዘ ጥያቄዎን ከታች በመጻፍ መጠየቅ ይችላሉ።',
    religionPrompt: 'እባክዎ የሃይማኖት ትውፊትዎን ይምረጡ፦',
    languageSet: name => `ቋንቋ ወደ ${name} ተቀናብሯል።`,
    switch: target => `${target} ይሞክሩ። ካልተሳካ፣ ከታች ያለውን የጥያቄ ቁልፍ በመጠቀም ባለሙያዎቻችንን ይጠይቁ።`,
    noAnswer: 'አሁን መልስ ማግኘት አልቻልኩም።',
    serviceDisabled: 'የጥያቄና መልስ አገልግሎቱ አሁን አይገኝም። እባክዎ ቆይተው ይሞክሩ።',
    serviceError: 'ይቅርታ፣ ጥያቄዎን ማስኬድ አልቻልኩም። እባክዎ እንደገና ይሞክሩ።',
    appCta: 'ለተጨማሪ መረጃ የሞባይል መተግበሪያችንን ይጠቀሙ፦',
  },
  om: {
    clinical: 'Kiliinikaa',
    religious: 'Amantii',
    prompt: 'Maaloo haala tokko filadhu:',
    questionPrompt: 'Gaaffii fayyaa kee armaan gadii barreessi.',
    religiousQuestionPrompt: 'Gaaffii fayyaa amantii wajjin walqabatu armaan gadii barreessi.',
    religionPrompt: 'Maaloo amantii kee filadhu:',
    languageSet: name => `Afaan gara ${name}tti qindaa'e.`,
    switch: target => `${target} yaali. Yoo itti fufe, qabduu Gaaffii armaan gadii fayyadamuun ogeessota keenya gaafadhu.`,
    noAnswer: 'Amma deebii argachuu hin dandeenye.',
    serviceDisabled: 'Tajaajilli gaaffii fi deebii yeroo ammaa hin hojjetu. Maaloo yeroo biraa yaali.',
    serviceError: 'Dhiifama, gaaffii kee hojjechuu hin dandeenye. Maaloo irra deebi\'ii yaali.',
    appCta: 'Odeeffannoo fayyaa dabalataaf, appii TenaLink buufadhuutii fayyadami:',
  },
  ti: {
    clinical: 'ክሊኒካዊ',
    religious: 'ሃይማኖታዊ',
    prompt: 'በጃኻ ሓደ ኣገባብ ምረጽ፦',
    questionPrompt: 'ሕቶ ጥዕናኻ ኣብ ታሕቲ ጽሓፍ።',
    religiousQuestionPrompt: 'ምስ ሃይማኖትን ጥዕናን ዝተኣሳሰረ ሕቶኻ ኣብ ታሕቲ ጽሓፍ።',
    religionPrompt: 'እባኻ ሃይማኖትካ ምረጽ፦',
    languageSet: name => `ቋንቋ ናብ ${name} ተዳልዩ።`,
    switch: target => `${target} ፈትኑ። እንተ ቀጺሉ፣ ኣብ ታሕቲ ዘሎ ናይ ሕቶ መልክዒ ተጠቒምኩም ንሰብ ሞያና ሕተቱ።`,
    noAnswer: 'ሕጂ መልሲ ክረኽበልካ ኣይከኣልኩን።',
    serviceDisabled: 'ኣገልግሎት ሕቶን መልስን ኣብዚ ሰዓት ኣይሰርሕን እዩ። ጸኒሕኩም ፈትኑ።',
    serviceError: 'ይቕሬታ፣ ንሕቶኻ ክሰርሓሉ ኣይከኣልኩን። በጃኻ እንደገና ፈትን።',
    appCta: 'ንዝያዳ ሓበሬታ ጥዕና፣ ናይ ቴናሊንክ መተግበሪ ኣውርድኩም ተጠቐሙ፦',
  },
  so: {
    clinical: 'Caafimaad',
    religious: 'Diineed',
    prompt: 'Fadlan dooro qaabka:',
    questionPrompt: 'Hoos ku qor su\'aashaada caafimaad.',
    religiousQuestionPrompt: 'Hoos ku qor su\'aal caafimaad oo la xiriirta diinta.',
    religionPrompt: 'Fadlan dooro diintaada:',
    languageSet: name => `Luqadda waxaa loo dejiyay ${name}.`,
    switch: target => `Isku day ${target}. Haddii ay sii socoto, isticmaal badhanka Su\'aal ee hoose si aad u weydiiso khubaradayada.`,
    noAnswer: 'Hadda jawaab ma heli karin.',
    serviceDisabled: 'Adeegga su\'aalaha iyo jawaabaha hadda ma shaqaynayo. Fadlan mar dambe isku day.',
    serviceError: 'Waan ka xumahay, su\'aashaada ma farsamayn karin. Fadlan mar kale isku day.',
    appCta: 'Macluumaad caafimaad oo dheeraad ah, soo dejiso oo isticmaal app-ka TenaLink:',
  },
});

function ragTexts(langCode) {
  const code = (langCode ?? '').trim().toLowerCase();
  return RAG_TEXTS[code] ?? (code === 'or' ? RAG_TEXTS.om : RAG_TEXTS.en);
}

export function getRagLanguageSetText(langCode, languageName) {
  return ragTexts(langCode).languageSet(languageName);
}

function savedReligion(ctx) {
  const religion = ctx.state.user?.profile?.religion?.trim();
  return religion && religion.toLowerCase() !== 'not provided' ? religion : undefined;
}

function ragModeKeyboard(langCode) {
  const texts = ragTexts(langCode);
  return Markup.inlineKeyboard([
    [
      Markup.button.callback(texts.clinical, DOMAIN_CLINICAL),
      Markup.button.callback(texts.religious, DOMAIN_RELIGION),
    ],
  ]);
}

function contextSwitchKeyboard(domain, langCode) {
  const texts = ragTexts(langCode);
  const target = domain === 'religion' ? 'clinical' : 'religion';
  const label = target === 'clinical' ? texts.clinical : texts.religious;
  const callback = target === 'clinical' ? DOMAIN_CLINICAL : DOMAIN_RELIGION;
  return Markup.inlineKeyboard([Markup.button.callback(label, callback)]);
}

function religionKeyboard(langCode) {
  const code = (langCode ?? '').trim().toLowerCase();
  // These are intentionally RAG-only choices. The tree/profile religion UI is
  // unchanged; this selection is persisted to the same profile field.
  return Markup.inlineKeyboard([
    RAG_RELIGION_OPTIONS.map(([religionCode, labels]) =>
      Markup.button.callback(labels[code] ?? labels[code === 'or' ? 'om' : 'en'], `rag_religion_${religionCode}`)
    ),
  ]);
}

export function showRagPrompt(ctx) {
  const langCode = resolveChatLanguage(ctx);
  return ctx.reply(
    ragTexts(langCode).prompt,
    ragModeKeyboard(langCode)
  );
}

export function showClinicalPrompt(ctx) {
  return ctx.reply(ragTexts(resolveChatLanguage(ctx)).questionPrompt);
}

function showReligiousQuestionPrompt(ctx) {
  return ctx.reply(ragTexts(resolveChatLanguage(ctx)).religiousQuestionPrompt);
}

function showReligionPrompt(ctx) {
  const langCode = resolveChatLanguage(ctx);
  return ctx.reply(ragTexts(langCode).religionPrompt, religionKeyboard(langCode));
}

function selectRagDomain(ctx, domain) {
  updateChatSession(ctx.chat?.id, { ragDomain: domain, ragTurns: [] });
  return showClinicalPrompt(ctx);
}

export function isRagLanguage(langCode) {
  return RAG_SUPPORTED_LANGUAGES.has((langCode ?? '').trim().toLowerCase());
}

export function splitTelegramMessage(text, maxLength = TELEGRAM_MAX_LENGTH) {
  if (!text || text.length <= maxLength) return [text];
  const parts = [];
  let remaining = text;
  while (remaining.length > maxLength) {
    let splitAt = remaining.lastIndexOf('\n', maxLength);
    if (splitAt <= 0) splitAt = remaining.lastIndexOf(' ', maxLength);
    if (splitAt <= 0) splitAt = maxLength;
    parts.push(remaining.slice(0, splitAt).trimEnd());
    remaining = remaining.slice(splitAt).trimStart();
  }
  if (remaining) parts.push(remaining);
  return parts;
}

export function formatRagReply(res, langCode = 'en') {
  return res?.answer?.trim() || ragTexts(langCode).noAnswer;
}

export function registerRagHandlers(bot) {
  bot.command(
    'ask',
    withFriendlyErrors(async ctx => {
      const langCode = resolveChatLanguage(ctx);
      if (!isRagConfigured() || !isRagLanguage(langCode)) {
        return;
      }

      const inlineQuery = ctx.message.text.replace(/^\/ask(@\S+)?\s*/i, '').trim();
      if (inlineQuery) {
        return handleRagQuery(ctx, inlineQuery, langCode);
      }

      return showRagPrompt(ctx);
    })
  );

  bot.action(
    DOMAIN_CLINICAL,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      return selectRagDomain(ctx, 'clinical');
    })
  );

  bot.action(
    DOMAIN_RELIGION,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      if (savedReligion(ctx)) {
        updateChatSession(ctx.chat?.id, { ragDomain: 'religion', ragTurns: [] });
        return showReligiousQuestionPrompt(ctx);
      }
      return showReligionPrompt(ctx);
    })
  );

  bot.action(
    RELIGION_CHOICE_PATTERN,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      if (getChatSession(ctx.chat?.id)?.ragDomain === 'clinical') return;

      const religion = ctx.match[1];
      const user = await apiClient.updateUserProfile(ctx.state.telegramChatId, { religion });
      ctx.state.user = user;
      updateCachedUser(user);
      updateChatSession(ctx.chat?.id, { ragDomain: 'religion', ragTurns: [] });
      return showReligiousQuestionPrompt(ctx);
    })
  );

  bot.on(
    'text',
    withFriendlyErrors(async (ctx, next) => {
      if (!isRagConfigured()) return next();

      const session = getChatSession(ctx.chat?.id) ?? {};
      // Do not intercept active flows (staff question, topic idea, profile setup)
      if (session.botFlow) return next();

      const langCode = resolveChatLanguage(ctx);
      if (!isRagLanguage(langCode)) return next();

      const text = ctx.message?.text?.trim();
      if (!text || text.startsWith('/')) return next();

      return handleRagQuery(ctx, text, langCode);
    })
  );
}

async function handleRagQuery(ctx, query, langCode) {
  const chatId = ctx.chat?.id;
  const session = getChatSession(chatId) ?? {};
  const domain = session.ragDomain === 'religion'
    ? 'religion'
    : session.ragDomain === 'clinical'
      ? 'clinical'
      : null;
  if (!domain) return showRagPrompt(ctx);
  const religionType = savedReligion(ctx);

  const subjectId = ctx.state.user?.id ?? ctx.state.telegramChatId ?? String(chatId ?? 'anonymous');
  const priorTurns = Array.isArray(session.ragTurns) ? session.ragTurns.slice(-MAX_PRIOR_TURNS) : [];

  await ctx.sendChatAction('typing').catch(() => {});

  try {
    const res = await askRag({
      subjectId,
      query,
      languageCode: langCode,
      domain,
      religionType,
      priorTurns,
    });

    if (res?.status === 'ok' && res?.answer) {
      const nextTurns = [
        ...priorTurns,
        { role: 'user', text: query },
        { role: 'assistant', text: res.answer },
      ].slice(-MAX_PRIOR_TURNS);
      updateChatSession(chatId, { ragTurns: nextTurns });
    }

    const contextSwitchRefusal = ['out_of_scope', 'weak_retrieval', 'validation']
      .includes(res?.refuseKind);
    const langTexts = ragTexts(langCode);
    const switchTarget = domain === 'religion' ? langTexts.clinical : langTexts.religious;
    const formatted = contextSwitchRefusal
      ? langTexts.switch(switchTarget)
      : formatRagReply(res, langCode);
    const chunks = splitTelegramMessage(formatted);
    const successfulAnswer = res?.status === 'ok' && Boolean(res?.answer?.trim());
    const profileGender = ctx.state.user?.profile?.gender;
    const appAudience = profileGender === 'male' || profileGender === 'female'
      ? profileGender
      : 'generic';
    const appButton = successfulAnswer
      ? Markup.inlineKeyboard([[
        Markup.button.callback(
          getAppDownloadText(langCode, appAudience).buttonLabel,
          appDownloadCallback(langCode, appAudience),
        ),
      ]])
      : undefined;
    for (const [index, chunk] of chunks.entries()) {
      const keyboard = contextSwitchRefusal && index === chunks.length - 1
        ? contextSwitchKeyboard(domain, langCode)
        : undefined;
      await ctx.reply(chunk, keyboard);
    }
    if (appButton) {
      await ctx.reply(langTexts.appCta, appButton);
    }
    return;
  } catch (err) {
    log.warn({ err, status: err?.status }, 'Failed to get RAG response');
    const texts = ragTexts(langCode);
    if (err?.status === 503) {
      return ctx.reply(texts.serviceDisabled);
    }
    return ctx.reply(texts.serviceError);
  }
}

export default registerRagHandlers;
