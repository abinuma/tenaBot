import { Markup } from 'telegraf';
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

const DOMAIN_CLINICAL = 'rag_domain_clinical';
const DOMAIN_RELIGION = 'rag_domain_religion';
export const RAG_BROWSE_TREE = 'rag_browse_tree';

export function showRagPrompt(ctx) {
  return ctx.reply(
    'Ask me any health question directly, or choose a topic mode below:',
    Markup.inlineKeyboard([
      [
        Markup.button.callback('Health (Clinical)', DOMAIN_CLINICAL),
        Markup.button.callback('Faith & Health', DOMAIN_RELIGION),
      ],
      [Markup.button.callback('Browse Topics (Tree)', RAG_BROWSE_TREE)],
    ])
  );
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
  const answer = res?.answer?.trim() || 'I could not find an answer right now.';
  if (res?.status !== 'ok' || !Array.isArray(res?.citations) || res.citations.length === 0) {
    return answer;
  }

  const seen = new Set();
  const refs = [];
  for (const c of res.citations) {
    const label = [c.title, c.section, c.page ? `p.${c.page}` : null]
      .filter(Boolean)
      .join(' — ');
    if (label && !seen.has(label)) {
      seen.add(label);
      refs.push(`• ${label}`);
    }
  }

  return refs.length > 0 ? `${answer}\n\nSources:\n${refs.slice(0, 3).join('\n')}` : answer;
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
      updateChatSession(ctx.chat?.id, { ragDomain: 'clinical' });
      return ctx.reply('Clinical Q&A selected. Send your health question.');
    })
  );

  bot.action(
    DOMAIN_RELIGION,
    withFriendlyErrors(async ctx => {
      await ctx.answerCbQuery();
      updateChatSession(ctx.chat?.id, { ragDomain: 'religion' });
      return ctx.reply('Faith & Health Q&A selected. Send your question.');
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
  const domain = session.ragDomain === 'religion' ? 'religion' : 'clinical';
  const rawReligion = ctx.state.user?.profile?.religion?.trim();
  const religionType =
    rawReligion && rawReligion.toLowerCase() !== 'not provided' ? rawReligion : undefined;

  if (domain === 'religion' && !religionType) {
    return ctx.reply(
      'Please set your religion in your Profile first to ask Faith & Health questions, or use /ask to switch to Health (Clinical).'
    );
  }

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

    const formatted = formatRagReply(res);
    for (const chunk of splitTelegramMessage(formatted)) {
      await ctx.reply(chunk);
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
