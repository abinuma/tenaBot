import { describe, expect, it } from 'vitest';
import {
  escapeHtml,
  formatContentListMessage,
  formatContentMessage,
  formatEmptyTopicMessage,
  formatMissingTranslationMessage,
  formatTopicListMessage,
  splitForTelegram,
} from '../src/utils/messageFormatter.js';

describe('messageFormatter', () => {
  it('escapes HTML special characters correctly', () => {
    expect(escapeHtml('Hello & <World>')).toBe('Hello &amp; &lt;World&gt;');
    expect(escapeHtml(null)).toBe('');
  });

  it('splits long text for Telegram character limits', () => {
    const longParagraph = 'a'.repeat(3000);
    const text = `${longParagraph}\n\n${longParagraph}`;
    const chunks = splitForTelegram(text, 4000);

    expect(chunks.length).toBe(2);
    expect(chunks[0]).toBe(longParagraph);
    expect(chunks[1]).toBe(longParagraph);
  });

  it('formats topic list message with HTML tags', () => {
    const message = formatTopicListMessage('English');
    expect(message).toContain('<b>📚 Health Topics</b>');
    expect(message).toContain('English');
  });

  it('formats content list message with HTML tags', () => {
    const message = formatContentListMessage('Nutrition', 'Amharic');
    expect(message).toContain('<b>📚 Nutrition</b>');
    expect(message).toContain('Amharic');
  });

  it('formats content item message with HTML title and body', () => {
    const message = formatContentMessage({
      title: 'Balanced Diet',
      body: 'Eat fruits and vegetables.',
    });
    expect(message).toBe('<b>Balanced Diet</b>\n\nEat fruits and vegetables.');
  });

  it('escapes content title and body before placing them in Telegram HTML', () => {
    expect(formatContentMessage({ title: '<script>&', body: 'A & B < C > D' })).toBe(
      '<b>&lt;script&gt;&amp;</b>\n\nA &amp; B &lt; C &gt; D'
    );
  });

  it('formats missing translation message', () => {
    const message = formatMissingTranslationMessage('Oromo');
    expect(message).toContain('<i>Content in Oromo is coming soon.</i>');
  });

  it('formats empty topic message', () => {
    const message = formatEmptyTopicMessage('Maternal Health');
    expect(message).toContain('<b>Maternal Health</b>');
  });
});
