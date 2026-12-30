import { isRagUnsupportedLanguageCode } from './rag-supported-lang';

describe('rag unsupported languages', () => {
  it('rejects wal|hdy|ktb|sid', () => {
    for (const code of ['wal', 'hdy', 'ktb', 'sid', 'WAL']) {
      expect(isRagUnsupportedLanguageCode(code)).toBe(true);
    }
  });

  it('allows en/am/or/ar/ti/so/aa', () => {
    for (const code of ['en', 'am', 'or', 'ar', 'ti', 'so', 'aa']) {
      expect(isRagUnsupportedLanguageCode(code)).toBe(false);
    }
  });
});
