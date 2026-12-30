import {
  buildExtractiveAnswer,
  isEnglishLanguageCode,
  localCall1,
  shouldSkipCall1Llm,
  shouldUseExtractiveAnswer,
  truncateAtSentence,
} from './extractive';
import { passesPreLlmGate } from '../gates/pre-llm.gate';
import { buildCall2LanguageInstruction } from '../gemini/gemini.client';

describe('extractive fast path', () => {
  it('localCall1 keeps query and extracts expansion terms', () => {
    const r = localCall1('  How does stress affect my menstrual cycle?  ');
    expect(r.faithfulTranslation).toBe(
      'How does stress affect my menstrual cycle?',
    );
    expect(r.expansionTerms).toEqual(
      expect.arrayContaining(['stress', 'affect', 'menstrual', 'cycle']),
    );
    expect(r.expansionTerms).not.toContain('does');
  });

  it('shouldSkipCall1Llm only for English with no priors', () => {
    expect(
      shouldSkipCall1Llm({ languageCode: 'en', priorUserTurnCount: 0 }),
    ).toBe(true);
    expect(
      shouldSkipCall1Llm({ languageCode: 'am', priorUserTurnCount: 0 }),
    ).toBe(false);
    expect(
      shouldSkipCall1Llm({ languageCode: 'en', priorUserTurnCount: 1 }),
    ).toBe(false);
  });

  it('call1LlmEnabled=false skips only English standalone (never non-EN)', () => {
    expect(
      shouldSkipCall1Llm({
        languageCode: 'en',
        priorUserTurnCount: 0,
        call1LlmEnabled: false,
      }),
    ).toBe(true);
    expect(
      shouldSkipCall1Llm({
        languageCode: 'am',
        priorUserTurnCount: 0,
        call1LlmEnabled: false,
      }),
    ).toBe(false);
    expect(
      shouldSkipCall1Llm({
        languageCode: 'am',
        priorUserTurnCount: 1,
        call1LlmEnabled: false,
      }),
    ).toBe(false);
  });

  it('shouldUseExtractiveAnswer only for English when generative is off', () => {
    expect(isEnglishLanguageCode('en')).toBe(true);
    expect(isEnglishLanguageCode('AM')).toBe(false);
    expect(
      shouldUseExtractiveAnswer({
        generativeEnabled: false,
        languageCode: 'en',
      }),
    ).toBe(true);
    for (const code of ['am', 'or', 'ar']) {
      expect(
        shouldUseExtractiveAnswer({
          generativeEnabled: false,
          languageCode: code,
        }),
      ).toBe(false);
    }
    expect(
      shouldUseExtractiveAnswer({
        generativeEnabled: true,
        languageCode: 'en',
      }),
    ).toBe(false);
  });

  it('Call2 language instruction names the user language (not Amharic-only)', () => {
    const am = buildCall2LanguageInstruction({
      responseLanguageCode: 'am',
      responseLanguageName: 'Amharic',
    });
    expect(am).toContain('Amharic');
    expect(am).toContain('am');
    expect(am.toLowerCase()).toContain("user's language");
    expect(am).toMatch(/Geʽez|Ethiopic|Ge'ez/i);

    const or = buildCall2LanguageInstruction({
      responseLanguageCode: 'or',
      responseLanguageName: 'Oromo',
    });
    expect(or).toContain('Oromo');
    expect(or).toContain('or');
    expect(or.toLowerCase()).toContain('english');

    const ar = buildCall2LanguageInstruction({
      responseLanguageCode: 'ar',
    });
    expect(ar).toContain('ar');
    expect(ar).toMatch(/Arabic script/i);
  });

  it('buildExtractiveAnswer uses chunk body only (no section re-prefix)', () => {
    const r = buildExtractiveAnswer(
      [
        {
          id: 'a',
          documentId: 'medical',
          textEn: 'Stress raises cortisol and can delay periods.',
          section: 'How Stress Affects Your Cycle',
          page: 1,
          domain: 'clinical',
          tradition: null,
          title: 'Medical',
          sourceFile: 'x.pdf',
          version: 1,
          rrfScore: 1,
        },
      ],
      { maxChunks: 1 },
    );
    expect(r.used_chunk_ids).toEqual(['a']);
    expect(r.answer).toBe('Stress raises cortisol and can delay periods.');
    expect(r.answer).not.toMatch(/^How Stress Affects/);
  });

  it('truncateAtSentence prefers a sentence boundary', () => {
    const text =
      'First sentence ends here. Second sentence is longer and continues for a while.';
    expect(truncateAtSentence(text, 40)).toBe('First sentence ends here.');
  });

  /**
   * Identical EN query: RRF mirrors Leg C from A (no second embed, no RRF double-count).
   * Full pre-LLM gate still applies (not followUpRewrite).
   */
  it('identical-query Leg C mirror passes full pre-LLM gate', () => {
    expect(
      passesPreLlmGate({
        faithfulBestDistance: 0.2,
        originalBestDistance: 0.2, // mirrored from Leg A
        topRrfScore: 0.02,
        aIntersectCCount: 5, // |A| when C ≡ A
        followUpRewrite: false,
      }),
    ).toBe(true);

    // Null original without follow-up still fails closed
    expect(
      passesPreLlmGate({
        faithfulBestDistance: 0.2,
        originalBestDistance: null,
        topRrfScore: 0.02,
        aIntersectCCount: 0,
        followUpRewrite: false,
      }),
    ).toBe(false);
  });
});
