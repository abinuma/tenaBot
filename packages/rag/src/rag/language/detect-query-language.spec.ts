import {
  detectAnswerLanguageCode,
  resolveAnswerLanguageCode,
} from './detect-query-language';

describe('detectAnswerLanguageCode', () => {
  it('detects Amharic Geʽez when UI language is English', () => {
    const q = 'ጭንቀት የወር አበባ ዑደቴን እንዴት ይጎዳል?';
    expect(
      detectAnswerLanguageCode({ query: q, selectedCode: 'en' }),
    ).toBe('am');
    expect(resolveAnswerLanguageCode({ query: q, selectedCode: 'en' })).toBe(
      'am',
    );
  });

  it('keeps ti when Geʽez query and selected is ti', () => {
    const q = 'ጭንቀት ናይ ወርሓዊ ዑደተይ ከመይ ጌሩ የጽልዎ?';
    expect(
      detectAnswerLanguageCode({ query: q, selectedCode: 'ti' }),
    ).toBe('ti');
  });

  it('detects Arabic when UI is English', () => {
    const q = 'كيف يؤثر التوتر على دورتي الشهرية؟';
    expect(
      detectAnswerLanguageCode({ query: q, selectedCode: 'en' }),
    ).toBe('ar');
  });

  it('returns null for English Latin query', () => {
    expect(
      detectAnswerLanguageCode({
        query: 'How does stress affect my menstrual cycle?',
        selectedCode: 'en',
      }),
    ).toBeNull();
    expect(
      resolveAnswerLanguageCode({
        query: 'How does stress affect my cycle?',
        selectedCode: 'en',
      }),
    ).toBe('en');
  });

  it('normalizes eng → en', () => {
    expect(
      resolveAnswerLanguageCode({
        query: 'How does stress affect my cycle?',
        selectedCode: 'eng',
      }),
    ).toBe('en');
  });

  it('ignores tiny / empty queries', () => {
    expect(detectAnswerLanguageCode({ query: 'እ', selectedCode: 'en' })).toBeNull();
    expect(detectAnswerLanguageCode({ query: '', selectedCode: 'en' })).toBeNull();
  });
});
