import type { Call1Result } from '../gemini/gemini.client';
import type { RetrievedChunk } from '../retrieval/rrf.service';

const STOP = new Set([
  'a',
  'an',
  'and',
  'are',
  'about',
  'can',
  'does',
  'for',
  'from',
  'how',
  'into',
  'is',
  'my',
  'of',
  'on',
  'or',
  'that',
  'the',
  'this',
  'to',
  'what',
  'when',
  'where',
  'which',
  'why',
  'with',
  'you',
  'your',
]);

/** English standalone ask: skip Gemini Call1 — query is already retrieval-ready. */
export function localCall1(query: string): Call1Result {
  const faithfulTranslation = query.trim().replace(/\s+/g, ' ');
  const expansionTerms = [
    ...new Set(
      faithfulTranslation
        .toLowerCase()
        .split(/[^a-z0-9]+/i)
        .map((w) => w.trim())
        .filter((w) => w.length > 3 && !STOP.has(w)),
    ),
  ].slice(0, 8);
  return { faithfulTranslation, expansionTerms };
}

export function isEnglishLanguageCode(
  code: string | null | undefined,
): boolean {
  const c = (code || '').trim().toLowerCase();
  return c === 'en' || c === 'eng';
}

export function shouldSkipCall1Llm(params: {
  languageCode: string;
  priorUserTurnCount: number;
  /**
   * When false, skip Flash Call1 for standalone **English** asks only
   * (local embed of raw query). Non-EN never skips — EN-hub gates need Call1 rewrite.
   */
  call1LlmEnabled?: boolean;
}): boolean {
  if (params.priorUserTurnCount > 0) return false;
  const isEn = isEnglishLanguageCode(params.languageCode);
  // Non-EN always runs Call1 LLM (architecture: English faithfulTranslation for gates/retrieval).
  if (!isEn) return false;
  if (params.call1LlmEnabled === false) return true;
  return true;
}

/**
 * Extractive pastes English corpus text — only safe for English asks when
 * RAG_GENERATIVE_ANSWER is off. Any other RAG language must use Call2.
 */
export function shouldUseExtractiveAnswer(params: {
  generativeEnabled: boolean;
  languageCode: string;
}): boolean {
  return (
    !params.generativeEnabled && isEnglishLanguageCode(params.languageCode)
  );
}

/** Prefer a sentence end near maxChars; never claim mid-word cut is complete. */
export function truncateAtSentence(text: string, maxChars: number): string {
  const t = text.trim();
  if (t.length <= maxChars) return t;
  const slice = t.slice(0, maxChars);
  const lastEnd = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('? '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('.\n'),
    slice.lastIndexOf('?\n'),
    slice.lastIndexOf('!\n'),
  );
  if (lastEnd >= Math.floor(maxChars * 0.5)) {
    return slice.slice(0, lastEnd + 1).trimEnd();
  }
  const lastSpace = slice.lastIndexOf(' ');
  if (lastSpace > Math.floor(maxChars * 0.5)) {
    return `${slice.slice(0, lastSpace).trimEnd()}…`;
  }
  return `${slice.trimEnd()}…`;
}

/**
 * Grounded answer without Gemini Call2: top RRF chunk bodies only.
 * Does not re-prefix `section` — ingest already stores headings in textEn.
 */
export function buildExtractiveAnswer(
  chunks: RetrievedChunk[],
  opts?: { maxChunks?: number; maxChars?: number },
): { answer: string; used_chunk_ids: string[] } {
  const maxChunks = opts?.maxChunks ?? 2;
  const maxChars = opts?.maxChars ?? 3500;
  const top = chunks.slice(0, maxChunks);
  const answer = truncateAtSentence(
    top
      .map((c) => c.textEn.trim())
      .filter(Boolean)
      .join('\n\n'),
    maxChars,
  );
  return {
    answer,
    used_chunk_ids: top.map((c) => c.id),
  };
}
