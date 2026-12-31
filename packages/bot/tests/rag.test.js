import { describe, expect, it } from 'vitest';
import { formatRagReply, isRagLanguage, splitTelegramMessage } from '../src/handlers/rag.js';

describe('RAG language routing', () => {
  it('allows the 5 supported RAG languages', () => {
    for (const code of ['en', 'am', 'om', 'or', 'ti', 'so', 'EN', ' am ']) {
      expect(isRagLanguage(code)).toBe(true);
    }
  });

  it('excludes tree-only languages', () => {
    for (const code of ['wal', 'hdy', 'ktb', 'sid', '', null, undefined]) {
      expect(isRagLanguage(code)).toBe(false);
    }
  });
});

describe('formatRagReply & splitTelegramMessage', () => {
  it('formats ok response with deduplicated citations', () => {
    const text = formatRagReply({
      status: 'ok',
      answer: 'Rest and hydration help.',
      citations: [
        { title: 'Medical', section: 'Cycle', page: 12 },
        { title: 'Medical', section: 'Cycle', page: 12 },
      ],
    });
    expect(text).toContain('Rest and hydration help.');
    expect(text).toContain('Sources:\n• Medical — Cycle — p.12');
    expect(text.match(/Medical — Cycle — p\.12/g)).toHaveLength(1);
  });

  it('omits citations on refuse or emergency responses', () => {
    const text = formatRagReply({
      status: 'refuse',
      answer: 'Please talk to a clinician.',
      citations: [{ title: 'Medical' }],
    });
    expect(text).toBe('Please talk to a clinician.');
  });

  it('splits messages exceeding Telegram 4096-char limit', () => {
    const longText = `${'a'.repeat(3000)}\n${'b'.repeat(2000)}`;
    const chunks = splitTelegramMessage(longText, 4096);
    expect(chunks).toHaveLength(2);
    expect(chunks[0].length).toBeLessThanOrEqual(4096);
    expect(chunks[1].length).toBeLessThanOrEqual(4096);
  });
});
