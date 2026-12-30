export type GlossaryEntry = {
  canonicalEn: string;
  synonymsEn: string[];
};

export const GLOSSARY_APPEND_CAP = 8;

/**
 * Longest-phrase first: match synonyms / canonical against faithful EN,
 * append unmatched canonicals to build retrievalQuery.
 */
export function appendGlossaryTerms(
  faithfulEn: string,
  entries: GlossaryEntry[],
  cap: number = GLOSSARY_APPEND_CAP,
): { retrievalQuery: string; appended: string[] } {
  const haystack = (faithfulEn ?? '').toLowerCase();
  if (!haystack.trim() || entries.length === 0) {
    return { retrievalQuery: faithfulEn ?? '', appended: [] };
  }

  type Phrase = { phrase: string; canonical: string };
  const phrases: Phrase[] = [];
  for (const e of entries) {
    phrases.push({ phrase: e.canonicalEn.toLowerCase(), canonical: e.canonicalEn });
    for (const syn of e.synonymsEn ?? []) {
      if (syn?.trim()) {
        phrases.push({ phrase: syn.toLowerCase().trim(), canonical: e.canonicalEn });
      }
    }
  }
  phrases.sort((a, b) => b.phrase.length - a.phrase.length);

  const matchedCanonicals = new Set<string>();
  const usedSpans: Array<{ start: number; end: number }> = [];

  const overlaps = (start: number, end: number) =>
    usedSpans.some((s) => !(end <= s.start || start >= s.end));

  for (const { phrase, canonical } of phrases) {
    if (!phrase || matchedCanonicals.has(canonical)) continue;
    let from = 0;
    while (from <= haystack.length - phrase.length) {
      const idx = haystack.indexOf(phrase, from);
      if (idx < 0) break;
      const end = idx + phrase.length;
      const boundaryOk =
        (idx === 0 || !/[a-z0-9]/i.test(haystack[idx - 1]!)) &&
        (end === haystack.length || !/[a-z0-9]/i.test(haystack[end]!));
      if (boundaryOk && !overlaps(idx, end)) {
        matchedCanonicals.add(canonical);
        usedSpans.push({ start: idx, end });
        break;
      }
      from = idx + 1;
    }
  }

  const appended: string[] = [];
  for (const canonical of matchedCanonicals) {
    if (appended.length >= cap) break;
    // Only append if canonical not already present as whole word
    const already = new RegExp(
      `\\b${escapeRegExp(canonical)}\\b`,
      'i',
    ).test(faithfulEn);
    if (!already) appended.push(canonical);
  }

  const retrievalQuery = appended.length
    ? `${faithfulEn.trim()} ${appended.join(' ')}`.trim()
    : faithfulEn.trim();

  return { retrievalQuery, appended };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
