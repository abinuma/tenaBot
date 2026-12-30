import { appendGlossaryTerms } from './glossary.append';

const entries = [
  {
    canonicalEn: 'menstruation',
    synonymsEn: ['period', 'menses'],
  },
  {
    canonicalEn: 'sexually transmitted infection',
    synonymsEn: ['STI', 'STD'],
  },
  {
    canonicalEn: 'natural family planning',
    synonymsEn: ['NFP', 'fertility awareness'],
  },
];

describe('appendGlossaryTerms', () => {
  it('appends canonical when synonym matched (longest phrase first)', () => {
    const { retrievalQuery, appended } = appendGlossaryTerms(
      'What is an STI and when is my period irregular?',
      entries,
    );
    expect(appended).toEqual(
      expect.arrayContaining([
        'sexually transmitted infection',
        'menstruation',
      ]),
    );
    expect(retrievalQuery).toContain('sexually transmitted infection');
    expect(retrievalQuery).toContain('menstruation');
  });

  it('prefers longer phrase over short substring traps', () => {
    const { appended } = appendGlossaryTerms(
      'Tell me about fertility awareness methods',
      entries,
    );
    expect(appended).toContain('natural family planning');
  });

  it('caps appended terms', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      canonicalEn: `term${i}`,
      synonymsEn: [`syn${i}`],
    }));
    const text = many.map((e) => e.synonymsEn[0]).join(' ');
    const { appended } = appendGlossaryTerms(text, many, 3);
    expect(appended.length).toBeLessThanOrEqual(3);
  });
});
