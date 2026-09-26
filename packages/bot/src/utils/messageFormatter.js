import {
  BUTTON,
  FALLBACK_LANGUAGE,
  FALLBACK_LANGUAGE_LABEL,
  TELEGRAM_MESSAGE_LIMIT,
} from './constants.js';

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

export function formatTopicListMessage(langName) {
  return `<b>📚 Health Topics</b>\n\nChoose a topic to read in ${escapeHtml(langName)}:`;
}

export function formatContentListMessage(topicName, langName) {
  return `<b>📚 ${escapeHtml(topicName)}</b>\n\nAvailable in ${escapeHtml(langName)}. Select an article:`;
}

export function formatContentMessage(content) {
  return [`<b>${escapeHtml(content.title)}</b>`, escapeHtml(content.body)].join('\n\n');
}

export function formatMissingTranslationMessage(langName) {
  return `<i>Content in ${escapeHtml(langName)} is coming soon.</i>\n\nWould you like to read it in ${FALLBACK_LANGUAGE_LABEL} instead?`;
}

export function formatEmptyTopicMessage(topicName) {
  return `There is no published article in <b>${escapeHtml(topicName)}</b> yet.\n\nPlease check back soon.`;
}

export function formatUnavailableContentMessage() {
  return 'This article is no longer available.\n\nPlease open the topic again.';
}

export function formatMainMenuMessage() {
  return [
    'Welcome to TenaLink 👋',
    '',
    `${BUTTON.learn} — browse health topics`,
    `${BUTTON.language} — change your language`,
    `${BUTTON.question} — send a health question`,
    `${BUTTON.assistance} — get help and emergency guidance`,
    `${BUTTON.profile} — update optional profile details`,
  ].join('\n');
}

export function hasContentInOtherLanguage(langCode) {
  return langCode !== FALLBACK_LANGUAGE;
}
