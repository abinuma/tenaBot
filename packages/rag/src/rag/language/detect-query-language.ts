/**
 * Detect answer language from the query *script* when it clearly differs from
 * the client-selected LanguageOption (e.g. Amharic Geʽez typed while UI is EN).
 * Returns a LanguageOption.code or null to keep the selected language.
 */

const GEEZ = /[\u1200-\u137F\u1380-\u139F\u2D80-\u2DDF]/;
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

function letterCount(text: string): number {
  const m = text.match(/\p{L}/gu);
  return m?.length ?? 0;
}

function countMatches(text: string, re: RegExp): number {
  const m = text.match(new RegExp(re.source, 'gu'));
  return m?.length ?? 0;
}

/**
 * @param selectedCode — LanguageOption.code from languageId (may be null)
 */
export function detectAnswerLanguageCode(params: {
  query: string;
  selectedCode?: string | null;
}): string | null {
  const query = params.query?.trim() ?? '';
  if (!query) return null;

  const selected = (params.selectedCode ?? '').trim().toLowerCase();
  const letters = letterCount(query);
  if (letters < 4) return null;

  const geez = countMatches(query, GEEZ);
  const arabic = countMatches(query, ARABIC);

  // Majority / substantial script share (avoid flipping on one borrowed glyph).
  const geezShare = geez / letters;
  const arabicShare = arabic / letters;

  if (geezShare >= 0.35 || geez >= 8) {
    // Both am and ti use Ethiopic; honor selection when already Geʽez.
    if (selected === 'am' || selected === 'ti') return selected;
    return 'am';
  }
  if (arabicShare >= 0.35 || arabic >= 8) {
    return 'ar';
  }

  return null;
}

/** Normalize ISO-ish codes used in the product (`eng` → `en`). */
export function normalizeLanguageCode(code: string | null | undefined): string {
  const c = (code ?? '').trim().toLowerCase();
  if (!c) return 'en';
  if (c === 'eng') return 'en';
  return c;
}

/** Resolve effective answer language code (detected overrides selected when set). */
export function resolveAnswerLanguageCode(params: {
  query: string;
  selectedCode: string | null | undefined;
}): string {
  const selected = normalizeLanguageCode(params.selectedCode);
  const detected = detectAnswerLanguageCode({
    query: params.query,
    selectedCode: selected,
  });
  return detected ?? selected;
}
