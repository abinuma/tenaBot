import { Markup } from 'telegraf';
import apiClient from '../apiClient.js';
import { updateCachedUser } from '../middleware/userContext.js';
import { askRag, isRagConfigured } from '../ragClient.js';
import { withFriendlyErrors } from '../middleware/errorHandler.js';
import { getChatSession, resolveChatLanguage, updateChatSession } from '../session/chatSession.js';
import { createLogger } from '../utils/logger.js';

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
  ['catholic', 'Catholic'],
  ['muslim', 'Muslim/Islam'],
  ['protestant', 'Protestant'],
]);

function savedReligion(ctx) {
  const religion = ctx.state.user?.profile?.religion?.trim();
  return religion && religion.toLowerCase() !== 'not provided' ? religion : undefined;
}

function ragModeKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('Clinical', DOMAIN_CLINICAL),
      Markup.button.callback('Religious', DOMAIN_RELIGION),
    ],
  ]);
}

function religionKeyboard() {
  // These are intentionally RAG-only choices. The tree/profile religion UI is
  // unchanged; this selection is persisted to the same profile field.
  return Markup.inlineKeyboard([
    RAG_RELIGION_OPTIONS.map(([code, label]) =>
      Markup.button.callback(label, `rag_religion_${code}`)
    ),
  ]);
}

export function showRagPrompt(ctx) {
  return ctx.reply(
    'You can ask me any health question directly by typing below, or choose a mode:',
    ragModeKeyboard()
  );
}

export function showClinicalPrompt(ctx) {
  return ctx.reply('You can ask me any health question directly by typing below.');
}

function showReligionPrompt(ctx) {
  return ctx.reply('Please choose your religious tradition:', religionKeyboard());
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

export function formatRagReply(res) {
  return res?.answer?.trim() || 'I could not find an answer right now.';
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
        return showClinicalPrompt(ctx);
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
      return showClinicalPrompt(ctx);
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
    const formatted = res?.refuseKind === 'validation'
      ? 'Try Clinical or Religious. If it persists, ask our professionals using the Question button below.'
      : formatRagReply(res);
    for (const chunk of splitTelegramMessage(formatted)) {
      await ctx.reply(chunk);
    }
    if (res?.status === 'refuse' && contextSwitchRefusal) {
      await ctx.reply('Would you like to switch context?', ragModeKeyboard());
    }
    return;
  } catch (err) {
    log.warn({ err, status: err?.status }, 'Failed to get RAG response');
    if (err?.status === 503) {
      return ctx.reply('Q&A service is currently disabled. Please browse the menu topics.');
    }
    return ctx.reply('Sorry, I could not process your question right now. Please try again later.');
  }
}

export default registerRagHandlers;
