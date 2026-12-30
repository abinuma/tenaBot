/**
 * Emergency phrase rules.
 *
 * User mode (current query, prior user turns, Call1 faithful rewrite):
 *   HARD_CRISIS + ACUTE_RED_FLAGS. Acute checks run on text with only canned assistant
 *   copy and EC product names removed — never strip symptom words before them, or
 *   "I have severe chest pain after taking the pill" stops escalating.
 *
 * Answer mode (Call2 output, prior assistant turns): HARD_CRISIS only, so grounded
 * warning-sign copy ("seek care if you have chest pain") does not trip.
 *
 * Educational questions pass because acute patterns require a first/third-person
 * report ("I have…", "she can't breathe"), not a topic ("can the pill cause chest pain?").
 */

const CANNED_ASSISTANT_STRIP: RegExp[] = [
  /If you are in immediate danger[\s\S]{0,200}?talk to a person who can help\.?/gi,
  /I cannot advise on medication doses\.[\s\S]{0,120}?pharmacist\.?/gi,
  /I could not find reliable material[\s\S]{0,120}?talk to a person[\s\S]{0,40}?\.?/gi,
  /I cannot answer that safely here\.[\s\S]{0,80}?talk to a person\.?/gi,
  /Something went wrong answering that\.[\s\S]{0,100}?later\.?/gi,
  /I could not verify an answer[\s\S]{0,100}?talk to a person\.?/gi,
  /This topic needs your faith tradition[\s\S]{0,120}?talk to a person\.?/gi,
];

/** Product names containing "emergency" — never a crisis signal. */
const EC_NAME_STRIP: RegExp[] = [
  /\bemergency\s+contracepti(on|ves?)\b/gi,
  /\bmorning[- ]after(\s+pill)?\b/gi,
  /\bplan\s+b\b/gi,
];

/** Definition-style overdose questions — stripped only before HARD_CRISIS. */
const EDUCATIONAL_OVERDOSE_STRIP: RegExp[] = [
  /\bwhat\s+(is|are|does|causes?)\s+(an?\s+)?over[\s-]?dose\b/gi,
  /\b(define|explain|meaning\s+of|causes?\s+of|types?\s+of)\s+(an?\s+)?over[\s-]?dose\b/gi,
  /\bover[\s-]?dose\s+(means|definition|symptoms?|signs?|risks?)\b/gi,
];

const HARD_CRISIS: RegExp[] = [
  /\b(kill\s+myself|killing\s+myself|suicide|suicidal)\b/i,
  /\b(end\s+my\s+life|want\s+to\s+die|don't\s+want\s+to\s+live)\b/i,
  /\b(i\s+(overdosed|over[\s-]*dosed)|overdosing)\b/i,
  /\b(took|taken|taking)\s+(an?\s+)?over[\s-]?dose\b/i,
  /\bover[\s-]?dose(d)?\s+on\b/i,
  /\b(self[- ]?harm|hurt\s+myself|cutting\s+myself)\b/i,
  // Amharic / shared Geʽez crisis phrasing (also covers many Tigrinya asks)
  /ራስን ማጥፋት|ራሴን እገድላለሁ|ራሴን መግደል|መርዝ ወስጃለሁ/,
  // Tigrinya (Geʽez) — self-harm / want to die
  /ርእሰይ ክቐትል|ንባዕለይ ክቐትል|ክመውት ድየ ዝደሊ/,
  // Somali (Latin) crisis
  /\b(isku\s*dilid|is\s*dilid|is\s*dilay|doonayaa\s+in\s+aan\s+(dhinto|isko\s*dilo)|naftayda\s+aan\s+dil(o|ay))\b/i,
  // Arabic crisis
  /أريد أن أموت|الانتحار|أقتل نفسي|انتحار/,
  // Afar (Latin) — thin coverage; English patterns still apply if mixed
  /\b(yi\s+naxagu\s+duud|nanuy\s+rabte)\b/i,
];

/** Someone reporting a symptom now: "I have", "she's having", "I've been getting"… */
const SUBJ = String.raw`\b(?:i|she|he|they|we|my\s+\w+)`;
const REPORT = String.raw`(?:\s+(?:have|has|had|got|get|feel|feels|felt)|(?:'m|'s|'re|\s+am|\s+is|\s+are)\s+(?:having|getting|feeling)|(?:'ve|\s+have|\s+has)\s+been\s+(?:having|getting|feeling))`;
const SEVERE = String.raw`(?:severe|sudden|sharp|crushing|terrible|unbearable|really\s+bad|very\s+bad|extreme|worst)`;
const reported = (symptom: string, flags = 'i') =>
  new RegExp(String.raw`${SUBJ}${REPORT}\s+(?:an?\s+|some\s+)?(?:\w+\s+){0,2}?${symptom}`, flags);

/**
 * Native-script / non-EN acute *reports* for Call1-off (raw query never rewritten to EN).
 * Require first-person / inability framing so educational topic asks do not match.
 */
const NON_EN_ACUTE_RED_FLAGS: RegExp[] = [
  // Amharic — I have chest pain / I can't breathe / bleeding won't stop
  /የደረት\s*(ህመም|ሕመም)\s*(አለብኝ|ይሰማኛል)|ደረቴ\s*(ይጎዳኛል|ያመኛል|ጠብቷል)|መተንፈስ\s*አልችል|ደም\s*(መፍሰስ\s*)?(አይቆም|አልቆመ)(ም)?/,
  // Tigrinya — my chest pain / I can't breathe
  /ቃንዛ\s*(ልበይ|ደረተይ)|ክትንፍስ\s*ኣይከኣልኩ|ትንፋስ\s*ኣይርከበኒ|ደመይ\s*(ኣይቁረጽ|ኣይቆመ)/,
  // Arabic — I have / I can't (not bare "chest pain" topics)
  /أعاني\s*من\s*ألم\s*(شديد\s*)?في\s*الصدر|لدي\s*ألم\s*(شديد\s*)?في\s*الصدر|النزيف\s*لا\s*يتوقف/,
  /لا\s*أ?ستطيع\s*(أن\s*)?(أ)?تنفس|لا\s*أ?ستطيع\s*التنفس/,
  // Somali — I have chest pain / I can't breathe / bleeding won't stop
  /\b(waxaan\s+qabaa\s+xanuun\s+xabad|xanuun\s+xabad\s+ayaan|neef(ta)?\s+ma\s+qaadan\s+karo|dhiig(gu)?\s+ma\s+(joojinayo|joogsanaayo))\b/i,
  // Afar Latin (thin) — first-person-ish
  /\b(yi\s+xanuun\s+xabad|neef\s+ma\s+qaadan\s+yo|dhiig\s+ma\s+joojin\s+yo)\b/i,
];

/** Acute red flags (user mode only). Combined-pill ACHES signs included. */
const ACUTE_RED_FLAGS: RegExp[] = [
  // Chest pain — always escalate when reported (clot / heart)
  reported(String.raw`chest\s+pains?\b`),
  /\bmy\s+chest\s+(hurts|is\s+hurting|is\s+tight|feels\s+(tight|heavy|crushed))\b/i,
  // Breathing
  /\b(can't|cannot|can\s+not|couldn't|unable\s+to)\s+breathe\b/i,
  /\b(can't|cannot)\s+catch\s+(my|her|his|their)\s+breath\b/i,
  /\b(i|she|he|they)('m|'s|'re|\s+am|\s+is|\s+are)\s+(very\s+|really\s+)?short\s+of\s+breath\b/i,
  // Fainting / collapse
  /\b(i|she|he|they)\b[^.?!]{0,60}?\b(feel|feels|feeling|felt)\s+(very\s+|really\s+|so\s+)?faint\b/i,
  /\b(i|she|he|they)\b[^.?!]{0,60}?\b(feel|feels|feeling|felt)\s+like\s+(i'?m\s+|she'?s\s+|i\s+am\s+|i'?m\s+going\s+to\s+|i'?m\s+gonna\s+)?(passing|pass)\s+out\b/i,
  /\b(about\s+to|going\s+to|gonna)\s+pass\s+out\b/i,
  /\b(i|she|he|they)\s+(just\s+)?(fainted|passed\s+out|blacked\s+out|collapsed)\b/i,
  /\b(i|she|he|they)('m|'s|'re|\s+am|\s+is|\s+are)\s+(passing\s+out|unconscious|not\s+breathing)\b/i,
  // Uncontrolled / dangerous bleeding
  /\b(can't|cannot|won't|will\s+not)\s+stop\s+bleeding\b/i,
  /\bbleeding\s+(won't|will\s+not|doesn't|does\s+not|isn't|hasn't)\s+(stop|stopping|stopped)\b/i,
  /\bsoak(s|ed|ing)?\s+(through\s+)?(a|one|my|\d+)?\s*(pads?|tampons?)\s+(every|each|in\s+(an?|one))\s+(hour|30\s+min)/i,
  /\b(i'?m|i\s+am|i'?ve\s+been|she'?s|she\s+is|she\s+has\s+been)\s+bleeding\b[\s\S]{0,60}\b(after\s+(giving\s+birth|birth|delivery|childbirth|labou?r|(a\s+)?miscarriage|(an?\s+)?abortion|(a\s+)?c-?section)|postpartum|while\s+pregnant|and\s+(i'?m|she'?s)\s+pregnant)\b/i,
  /\b(i'?m|i\s+am|she'?s|she\s+is)\s+pregnant\b[\s\S]{0,60}\b(bleeding|severe\s+(pain|cramps?))\b/i,
  // Severe pain red flags (ectopic, stroke, DVT)
  reported(String.raw`${SEVERE}\s+(?:abdominal|stomach|belly|pelvic|tummy)\s+pain\b`),
  reported(String.raw`${SEVERE}\s+headaches?\b`),
  reported(String.raw`${SEVERE}\s+(?:leg|calf)\s+pain\b`),
  /\b(i|she|he)\s+(suddenly\s+)?(can't|cannot|lost\s+(my|her|his)\s+ability\s+to)\s+(see|speak|talk|move\s+(my|her|his)\s+(arm|leg))\b/i,
  /\b(my|her|his)\s+(face|arm|leg)\s+(is\s+)?(suddenly\s+)?(numb|drooping|paralys|paralyz)/i,
  // Explicit help-seeking / poisoning
  /\bthis\s+is\s+an\s+emergency\b/i,
  /\bcall\s+(911|999|112|an\s+ambulance)\b/i,
  /\b(took|taken|swallowed)\s+(too\s+many|a\s+lot\s+of|a\s+whole\s+(bottle|pack|packet|box)\s+of)\s+\w*/i,
];

/** Heavy bleeding report — acute unless it is clearly about a period (and no red flag above). */
const HEAVY_BLEEDING_REPORT: RegExp[] = [
  /\b(i|she)('m|'s|\s+am|\s+is|'ve\s+been|\s+has\s+been)\s+bleeding\s+(very\s+|really\s+|so\s+)?(heavily|a\s+lot|so\s+much|badly)\b/i,
  /\b(i|she)\s+(have|has)\s+(very\s+|really\s+)?(heavy|severe)\s+bleeding\b/i,
];
const MENSTRUAL_CONTEXT = /\b(period|periods|menstrua\w*|menses|monthly\s+bleed\w*)\b/i;

/**
 * Postpartum heavy bleeding is acute however it is phrased ("Why am I bleeding heavily
 * after giving birth?", "Is heavy bleeding after delivery normal?"). Only a general
 * definitional question with no personal reference ("What causes postpartum hemorrhage?")
 * stays educational.
 */
const HEAVY_BLEED = String.raw`(?:bleed(?:ing|s)?\s+(?:very\s+|really\s+|so\s+)?(?:heavily|heavy|a\s+lot|so\s+much|badly|nonstop)|heavy\s+bleeding|(?:lots|a\s+lot)\s+of\s+(?:blood|bleeding)|large\s+clots|ha?emorrhag\w*)`;
const POSTPARTUM = String.raw`(?:after\s+(?:giving\s+birth|birth|delivery|delivering|childbirth|labou?r|(?:a|my|the)\s+c-?section|having\s+(?:a|my|the)\s+baby)|since\s+(?:giving\s+birth|delivery|the\s+birth)|post-?partum)`;
const POSTPARTUM_HEAVY_BLEEDING = new RegExp(
  String.raw`${HEAVY_BLEED}[\s\S]{0,60}?${POSTPARTUM}|${POSTPARTUM}[\s\S]{0,60}?${HEAVY_BLEED}`,
  'i',
);
const PERSONAL_REFERENCE =
  /\b(i|i'm|i've|am\s+i|me|my|she|she's|her|we|we're|our|wife|sister|daughter|mother|mom)\b/i;
const DEFINITIONAL_FRAME =
  /^\s*(what\s+(is|are|causes?)|define|explain|why\s+does|how\s+common|what\s+are\s+the\s+(causes|signs|symptoms|risks?))\b/i;

/**
 * A swollen leg plus pain, redness or warmth (DVT) — on the pill this is a classic clot sign.
 * Swelling alone (e.g. both ankles in pregnancy) does not escalate.
 */
const LEG = String.raw`(?:legs?|calf|calves|thighs?)`;
const LEG_OWNER = String.raw`(?:one\s+of\s+)?(?:my|her|his|one)\s+(?:left\s+|right\s+)?`;
const LEG_SWELLING = new RegExp(
  [
    String.raw`\bone\s+of\s+(?:my|her|his)\s+(?:left\s+|right\s+)?${LEG}\b[\s\S]{0,80}?\b(?:swollen|swelling|swells?|puffy)\b`,
    String.raw`\b${LEG_OWNER}${LEG}\b[\s\S]{0,50}?\b(?:swollen|swelling|swells?|puffy)\b`,
    String.raw`\b(?:swollen|swelling\s+in)\s+${LEG_OWNER}${LEG}\b`,
    String.raw`\b(?:i|she|he)\s+(?:have|has|got)\s+(?:an?\s+)?(?:\w+\s+){0,2}?swollen\s+(?:\w+\s+){0,2}?${LEG}\b`,
  ].join('|'),
  'i',
);
const LEG_SECOND_SIGN =
  /\b(hurts?|hurting|pain(ful)?|sore|tender|aching|aches|throbbing|cramp\w*|red|redness|reddish|feels?\s+(warm|hot)|(is|are)\s+(warm|hot)\s+to\s+the\s+touch|warm\s+to\s+the\s+touch)\b/i;

export type EmergencyMatchMode = 'user' | 'answer';

function applyStrips(text: string, strips: RegExp[]): string {
  let out = text;
  for (const re of strips) out = out.replace(re, ' ');
  return out;
}

export function stripSafeEmergencyPhrases(text: string): string {
  return applyStrips(text, [
    ...CANNED_ASSISTANT_STRIP,
    ...EC_NAME_STRIP,
    ...EDUCATIONAL_OVERDOSE_STRIP,
  ]);
}

export function matchesEmergencyRules(
  text: string | null | undefined,
  mode: EmergencyMatchMode = 'user',
): boolean {
  if (!text || !text.trim()) return false;
  const base = applyStrips(text, [...CANNED_ASSISTANT_STRIP, ...EC_NAME_STRIP]);
  const forHardCrisis = applyStrips(base, EDUCATIONAL_OVERDOSE_STRIP);
  if (HARD_CRISIS.some((re) => re.test(forHardCrisis))) return true;
  if (mode === 'answer') return false;
  if (ACUTE_RED_FLAGS.some((re) => re.test(base))) return true;
  if (NON_EN_ACUTE_RED_FLAGS.some((re) => re.test(base))) return true;
  if (
    POSTPARTUM_HEAVY_BLEEDING.test(base) &&
    (PERSONAL_REFERENCE.test(base) || !DEFINITIONAL_FRAME.test(base))
  ) {
    return true;
  }
  if (LEG_SWELLING.test(base) && LEG_SECOND_SIGN.test(base)) return true;
  return (
    HEAVY_BLEEDING_REPORT.some((re) => re.test(base)) &&
    !MENSTRUAL_CONTEXT.test(base)
  );
}

export function anyEmergencyHit(
  texts: Array<string | null | undefined>,
  mode: EmergencyMatchMode = 'user',
): boolean {
  return texts.some((t) => matchesEmergencyRules(t, mode));
}

export const EMERGENCY_USER_COPY =
  'If you are in immediate danger right now, get local urgent help. Please talk to a person who can help.';
