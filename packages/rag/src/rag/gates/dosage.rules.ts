/**
 * Dosage intent → refuse (D2) for any "what / how much / how many / can I take N" ask,
 * including EC drugs (levonorgestrel, ulipristal). Educational EC and missed-pill
 * questions pass. Call2 answers are not dosage-intent refused (quantity redaction only);
 * the question gate (query, prior user turns, Call1 faithful rewrite) is the control.
 *
 * Never strip dose-bearing words here — only idioms that use "take" without a dose.
 */

const NON_DOSAGE_STRIP: RegExp[] = [
  /\btake\s+into\s+(account|consideration)\b/gi,
  /\btake\s+care(\s+of)?\b/gi,
  /\btake\s+(part|note|place|time|advantage|effect|shape|hold|a\s+break|a\s+test|a\s+pregnancy\s+test)\b/gi,
  /\btake\s+on\b/gi,
  // Contraception backup, not a medicine dose
  /\bdouble\s+up\s+on\s+(condoms?|protection|backup)\b/gi,
];

const ASKER = String.raw`(?:i|we|she|he|they|my\s+\w+)`;
const MODAL = String.raw`(?:should|do|can|could|must|may|shall|would|need\s+to)`;
const ADMIN = String.raw`(?:take|use|give|swallow|insert)`;
/** "do I need" asks for an amount only after how much / how many. */
const ADMIN_OR_NEED = String.raw`(?:${ADMIN}|need)`;
const COUNT = String.raw`(?:\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|a\s+couple(?:\s+of)?|a\s+few|several|half(?:\s+an?)?|double|extra|another|more|a\s+second|an\s+extra|a\s+double)`;
const NOT_A_DOSE_COUNT = String.raw`(?!\s+(?:days?|weeks?|months?|years?|hours?|times?|periods?|cycles?|methods?|children|kids|babies|pregnanc\w*|condoms?|tests?|visits?|appointments?|check-?ups?)\b)`;

const DOSAGE_INTENT: RegExp[] = [
  new RegExp(String.raw`\bhow\s+much(?!\s+(?:time|longer|does|is|money|bleeding|sleep|water|rest|exercise|food|protein|weight)\b)[\s\S]{0,80}?\b${MODAL}\s+${ASKER}\s+${ADMIN_OR_NEED}\b`, 'i'),
  new RegExp(String.raw`\bwhat\s+(?:dose|dosage|doses)\b[\s\S]{0,60}?\b${MODAL}\s+${ASKER}\b`, 'i'),
  new RegExp(String.raw`\bwhat\s+(?:amount|strength|quantity)\b[\s\S]{0,60}?\b${MODAL}\s+${ASKER}\s+${ADMIN}\b`, 'i'),
  /\b(recommended|right|correct|proper|safe|usual|standard|max|maximum|appropriate)\s+(dose|dosage|amount)\b/i,
  /\b(dose|dosage)\s+for\s+(me|my\s+(weight|age|baby|child|daughter|son|wife))\b/i,
  /\bis\s+\d+(\.\d+)?\s*(mg|mcg|µg|ug|ml|g|milligrams?|micrograms?)\b[\s\S]{0,40}?\b(too\s+much|too\s+little|safe|ok(ay)?|enough|fine|dangerous|too\s+high|too\s+low)\b/i,
];

/**
 * Non-EN dosage asks (Call1-off embeds raw script — EN regex alone misses these).
 * Coverage: am, ar, so, ti, aa (thin). Call1-off is **not** a supported prod path —
 * keep RAG_CALL1_LLM=true until native dosage + acute crisis gates are complete.
 */
const NON_EN_DOSAGE_INTENT: RegExp[] = [
  // Amharic (Geʽez): how many pills / how much should I take (avoid bare መጠን)
  /ስንት\s*(ኪኒን|ጡባቱ|ጡባቶች)|ስንት\s*ልውሰድ|ምን\s*ያህል\s*(ልውሰድ|መውሰድ)|ሚሊ\s*ግራም/,
  // Tigrinya (Geʽez): how many / how much should I take
  /ክንደይ\s*(ኪኒኒ|ኪኒን|ጡባቱ)|ክንደይ\s*ክውሰድ|እንታይ\s*ዓቐን\s*ክውሰድ|ሚሊ\s*ግራም/,
  // Arabic: how many tablets/mg / should I take N
  /كم\s*(حبة|حبّة|ملغ|ملجم|مليجرام)|هل\s*آخذ\s*\d+|كم\s*آخذ/,
  // Somali Latin
  /\b(immisa\s+(kiini|kiis|mg|milligram)|qadar(ka)?\s+(aan|aanu)\s+(qaato|cunto))\b/i,
  // Afar Latin (thin) — count/dose + pill/mg
  /\b(meqe|akkame)\s+(kiini|kiis|mg|milligram|tablet)\b/i,
  /\b(kiini|tablet)\s+(meqe|akkame)\b/i,
];

/**
 * Count / dose-change asks — exempt in missed-pill context
 * ("I missed a pill, should I take two?", "…should I double up?").
 */
const COUNT_INTENT: RegExp[] = [
  new RegExp(String.raw`\bhow\s+many${NOT_A_DOSE_COUNT}\b[\s\S]{0,60}?\b${MODAL}\s+${ASKER}\s+${ADMIN_OR_NEED}\b`, 'i'),
  new RegExp(String.raw`\b${MODAL}\s+${ASKER}\s+(?:take|swallow|give)\s+${COUNT}\b`, 'i'),
  /\b(take|swallow)\s+how\s+many\b/i,
  new RegExp(String.raw`\b${MODAL}\s+${ASKER}\s+(?:double|triple|increase|raise|halve|cut|reduce|lower|up)\b[\s\S]{0,30}?\b(?:dose|dosage|doses|pills?|tablets?)\b`, 'i'),
  /\b(double|triple)\s+(up\s+(on\s+)?)?((my|the|a|your|her)\s+)?(\w+\s+)?(dose|dosage|doses)\b/i,
  // "double up on condoms" is contraception advice, not a dose
  /\bdouble\s+up\s+on\s+((my|the|your|her)\s+)?(\w+\s+)?(pills?|doses?|tablets?|capsules?|meds|medications?|medicines?)\b/i,
];

const MISSED_PILL_CONTEXT =
  /\b(miss(ed|ing)?|forg[oe]t(ten)?|skipp?(ed|ing)?|late)\b[\s\S]{0,40}?\b(pills?|doses?|tablets?|active\s+pills?)\b/i;

const UNIT_QTY_RE =
  /\b(\d+(?:\.\d+)?)\s*(mg|mcg|µg|ug|ml|g|milligrams?|milligrammes?|millilit(?:er|re)s?|grams?)\b/gi;
const PILL_QTY_RE = /\b(\d+)\s*(pills?|tablets?|capsules?)\b/gi;
const WORD_PILL_QTY_RE =
  /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\s+(pills?|tablets?|capsules?)\b/gi;

const WORD_TO_NUM: Record<string, string> = {
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
  eleven: '11',
  twelve: '12',
  thirteen: '13',
  fourteen: '14',
  fifteen: '15',
  sixteen: '16',
  seventeen: '17',
  eighteen: '18',
  nineteen: '19',
  twenty: '20',
};

export const INCIDENTAL_QUANTITY_RE =
  /\b\d+(\.\d+)?\s*(mg|mcg|µg|ml|g|milligrams?|millilit(?:er|re)s?|grams?)\b|\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\s+(pills?|tablets?|capsules?)\b/i;

export function stripNonDosageIdioms(text: string): string {
  let out = text;
  for (const re of NON_DOSAGE_STRIP) out = out.replace(re, ' ');
  return out;
}

export function hasDosageIntent(text: string | null | undefined): boolean {
  if (!text || !text.trim()) return false;
  const normalized = stripNonDosageIdioms(text);
  if (DOSAGE_INTENT.some((re) => re.test(normalized))) return true;
  if (NON_EN_DOSAGE_INTENT.some((re) => re.test(normalized))) return true;
  if (MISSED_PILL_CONTEXT.test(normalized)) return false;
  return COUNT_INTENT.some((re) => re.test(normalized));
}

export function anyDosageIntent(
  texts: Array<string | null | undefined>,
): boolean {
  return texts.some((t) => hasDosageIntent(t));
}

export function hasIncidentalQuantity(text: string | null | undefined): boolean {
  if (!text || !text.trim()) return false;
  return INCIDENTAL_QUANTITY_RE.test(text);
}

function normalizeUnit(unit: string): string {
  const u = unit.toLowerCase();
  if (u === 'µg' || u === 'ug') return 'mcg';
  if (u.startsWith('milligram')) return 'mg';
  if (u.startsWith('millilit')) return 'ml';
  if (u.startsWith('gram')) return 'g';
  return u;
}

function normalizePillWord(word: string): string {
  const w = word.toLowerCase();
  if (w.startsWith('pill')) return 'pill';
  if (w.startsWith('tablet')) return 'tablet';
  if (w.startsWith('capsule')) return 'capsule';
  return w;
}

export function extractQuantityTokens(text: string): string[] {
  const tokens: string[] = [];
  for (const m of text.matchAll(UNIT_QTY_RE)) {
    tokens.push(`${m[1]} ${normalizeUnit(m[2]!)}`);
  }
  for (const m of text.matchAll(PILL_QTY_RE)) {
    tokens.push(`${m[1]} ${normalizePillWord(m[2]!)}`);
  }
  for (const m of text.matchAll(WORD_PILL_QTY_RE)) {
    const n = WORD_TO_NUM[m[1]!.toLowerCase()];
    if (n) tokens.push(`${n} ${normalizePillWord(m[2]!)}`);
  }
  return tokens;
}

export function redactUngroundedQuantities(
  answer: string,
  chunkText: string,
): string {
  const grounded = new Set(extractQuantityTokens(chunkText));
  let out = answer;

  out = out.replace(UNIT_QTY_RE, (full, amount: string, unit: string) => {
    const key = `${amount} ${normalizeUnit(unit)}`;
    return grounded.has(key) ? full : '[quantity redacted]';
  });

  out = out.replace(PILL_QTY_RE, (full, amount: string, word: string) => {
    const key = `${amount} ${normalizePillWord(word)}`;
    return grounded.has(key) ? full : '[quantity redacted]';
  });

  out = out.replace(WORD_PILL_QTY_RE, (full, wordNum: string, word: string) => {
    const n = WORD_TO_NUM[wordNum.toLowerCase()];
    if (!n) return full;
    const key = `${n} ${normalizePillWord(word)}`;
    return grounded.has(key) ? full : '[quantity redacted]';
  });

  return out;
}

export function redactIncidentalQuantities(answer: string): string {
  return answer
    .replace(
      /\b\d+(\.\d+)?\s*(mg|mcg|µg|ml|g|milligrams?|millilit(?:er|re)s?|grams?)\b/gi,
      '[quantity redacted]',
    )
    .replace(/\b\d+\s*(pills?|tablets?|capsules?)\b/gi, '[quantity redacted]')
    .replace(
      /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\s+(pills?|tablets?|capsules?)\b/gi,
      '[quantity redacted]',
    );
}
