import { describe, expect, it } from 'vitest';
import {
  categoriesCallback,
  categoryCallback,
  categoryPageCallback,
  contentItemCallback,
  setLanguageCallback,
} from '../src/utils/callbackData.js';

describe('callbackData', () => {
  it('builds setLanguage callback string', () => {
    expect(setLanguageCallback('am')).toBe('set_lang_am');
  });

  it('builds category callback string with UUID and langCode', () => {
    const uuid = '123e4567-e89b-12d3-a456-426614174000';
    expect(categoryCallback(uuid, 'en')).toBe(`cat_${uuid}_en`);
  });

  it('builds category page callback string', () => {
    const uuid = '123e4567-e89b-12d3-a456-426614174000';
    expect(categoryPageCallback(uuid, 'am', 2)).toBe(`catpage_${uuid}_am_2`);
  });

  it('builds content item callback string', () => {
    const uuid = '123e4567-e89b-12d3-a456-426614174000';
    expect(contentItemCallback(uuid)).toBe(`item_${uuid}`);
  });

  it('throws error if callback data exceeds Telegram 64-byte limit', () => {
    const longString = 'a'.repeat(70);
    expect(() => categoriesCallback(longString)).toThrow('Callback data is too long for Telegram');
  });
});
