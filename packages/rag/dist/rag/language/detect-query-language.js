"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.detectAnswerLanguageCode = detectAnswerLanguageCode;
exports.normalizeLanguageCode = normalizeLanguageCode;
exports.resolveAnswerLanguageCode = resolveAnswerLanguageCode;
const GEEZ = /[\u1200-\u137F\u1380-\u139F\u2D80-\u2DDF]/;
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
function letterCount(text) {
    const m = text.match(/\p{L}/gu);
    return m?.length ?? 0;
}
function countMatches(text, re) {
    const m = text.match(new RegExp(re.source, 'gu'));
    return m?.length ?? 0;
}
function detectAnswerLanguageCode(params) {
    const query = params.query?.trim() ?? '';
    if (!query)
        return null;
    const selected = (params.selectedCode ?? '').trim().toLowerCase();
    const letters = letterCount(query);
    if (letters < 4)
        return null;
    const geez = countMatches(query, GEEZ);
    const arabic = countMatches(query, ARABIC);
    const geezShare = geez / letters;
    const arabicShare = arabic / letters;
    if (geezShare >= 0.35 || geez >= 8) {
        if (selected === 'am' || selected === 'ti')
            return selected;
        return 'am';
    }
    if (arabicShare >= 0.35 || arabic >= 8) {
        return 'ar';
    }
    return null;
}
function normalizeLanguageCode(code) {
    const c = (code ?? '').trim().toLowerCase();
    if (!c)
        return 'en';
    if (c === 'eng')
        return 'en';
    return c;
}
function resolveAnswerLanguageCode(params) {
    const selected = normalizeLanguageCode(params.selectedCode);
    const detected = detectAnswerLanguageCode({
        query: params.query,
        selectedCode: selected,
    });
    return detected ?? selected;
}
//# sourceMappingURL=detect-query-language.js.map