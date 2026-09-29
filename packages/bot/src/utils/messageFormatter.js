import { t } from '../i18n/index.js';
import { FALLBACK_LANGUAGE, TELEGRAM_MESSAGE_LIMIT } from './constants.js';

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/**
 * Telegram rejects messages longer than 4096 characters. Content bodies can be up
 * to 20k, so the body is split on blank lines and hard-split as a last resort.
 */
export function splitForTelegram(text, limit = TELEGRAM_MESSAGE_LIMIT) {
  const chunks = [];
  let current = '';

  const flush = () => {
    if (current) {
      chunks.push(current);
      current = '';
    }
  };

  for (const paragraph of String(text ?? '').split(/\n{2,}/)) {
    if (!paragraph) continue;

    if (paragraph.length > limit) {
      flush();
      for (let offset = 0; offset < paragraph.length; offset += limit) {
        chunks.push(paragraph.slice(offset, offset + limit));
      }
      continue;
    }

    const candidate = current ? `${current}\n\n${paragraph}` : paragraph;
    if (candidate.length > limit) {
      flush();
      current = paragraph;
    } else {
      current = candidate;
    }
  }

  flush();
  return chunks.length > 0 ? chunks : [''];
}

/**
 * `langCode` is the language of the screen being rendered, which is not always the
 * user's stored language: browsing a topic in the fallback language renders English
 * labels even when the user chose another one. Values interpolated into HTML are escaped
 * here because the locale strings are sent with `parse_mode: 'HTML'`.
 */
export function formatTopicListMessage(langName, langCode, rootTopics = []) {
  const rootQuestions = [...new Set(rootTopics.map(topic => topic.heading?.trim()).filter(Boolean))];
  return [
    `<b>${t(langCode, 'content.topicListTitle')}</b>`,
    '',
    rootQuestions.length
      ? rootQuestions.map(escapeHtml).join('\n')
      : t(langCode, 'content.topicListPrompt', { lang: escapeHtml(langName) }),
  ].join('\n');
}

export function formatContentListMessage(topicName, langName, langCode) {
  return [
    `<b>${t(langCode, 'content.articleListTitlePrefix')}${escapeHtml(topicName)}</b>`,
    '',
    t(langCode, 'content.articleListPrompt', { lang: escapeHtml(langName) }),
  ].join('\n');
}

/** Article titles and bodies come from ContentTranslation, never from the catalog. */
export function formatContentMessage(content) {
  return [`<b>${escapeHtml(content.title)}</b>`, escapeHtml(content.body)].join('\n\n');
}

export function formatMissingTranslationMessage(langName, langCode) {
  return [
    `<i>${t(langCode, 'content.missingTranslationTitle', { lang: escapeHtml(langName) })}</i>`,
    '',
    t(langCode, 'content.missingTranslationPrompt', {
      fallback: escapeHtml(t(langCode, 'language.fallbackName')),
    }),
  ].join('\n');
}

export function formatEmptyTopicMessage(topicName, langCode) {
  return t(langCode, 'content.emptyTopic', { topic: escapeHtml(topicName) });
}

export function formatUnavailableContentMessage(langCode) {
  return t(langCode, 'content.unavailable');
}

export function formatMainMenuMessage(langCode) {
  const line = key => t(langCode, `menu.${key}`, { label: t(langCode, `buttons.${key}`) });

  return [
    t(langCode, 'menu.title'),
    '',
    line('learn'),
    line('language'),
    line('question'),
    line('assistance'),
    line('profile'),
  ].join('\n');
}

export function formatRequestCancelledMessage(langCode, flow) {
  if (flow?.startsWith('profile-')) {
    return t(langCode, 'profile.cancelled');
  }
  if (flow === 'question') return t(langCode, 'question.cancelled');
  return t(langCode, 'question.requestCancelled');
}

export function hasContentInOtherLanguage(langCode) {
  return langCode !== FALLBACK_LANGUAGE;
}
