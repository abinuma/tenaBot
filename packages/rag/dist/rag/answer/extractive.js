"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.localCall1 = localCall1;
exports.isEnglishLanguageCode = isEnglishLanguageCode;
exports.shouldSkipCall1Llm = shouldSkipCall1Llm;
exports.shouldUseExtractiveAnswer = shouldUseExtractiveAnswer;
exports.truncateAtSentence = truncateAtSentence;
exports.buildExtractiveAnswer = buildExtractiveAnswer;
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
function localCall1(query) {
    const faithfulTranslation = query.trim().replace(/\s+/g, ' ');
    const expansionTerms = [
        ...new Set(faithfulTranslation
            .toLowerCase()
            .split(/[^a-z0-9]+/i)
            .map((w) => w.trim())
            .filter((w) => w.length > 3 && !STOP.has(w))),
    ].slice(0, 8);
    return { faithfulTranslation, expansionTerms };
}
function isEnglishLanguageCode(code) {
    const c = (code || '').trim().toLowerCase();
    return c === 'en' || c === 'eng';
}
function shouldSkipCall1Llm(params) {
    if (params.priorUserTurnCount > 0)
        return false;
    const isEn = isEnglishLanguageCode(params.languageCode);
    if (!isEn)
        return false;
    if (params.call1LlmEnabled === false)
        return true;
    return true;
}
function shouldUseExtractiveAnswer(params) {
    return (!params.generativeEnabled && isEnglishLanguageCode(params.languageCode));
}
function truncateAtSentence(text, maxChars) {
    const t = text.trim();
    if (t.length <= maxChars)
        return t;
    const slice = t.slice(0, maxChars);
    const lastEnd = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('? '), slice.lastIndexOf('! '), slice.lastIndexOf('.\n'), slice.lastIndexOf('?\n'), slice.lastIndexOf('!\n'));
    if (lastEnd >= Math.floor(maxChars * 0.5)) {
        return slice.slice(0, lastEnd + 1).trimEnd();
    }
    const lastSpace = slice.lastIndexOf(' ');
    if (lastSpace > Math.floor(maxChars * 0.5)) {
        return `${slice.slice(0, lastSpace).trimEnd()}…`;
    }
    return `${slice.trimEnd()}…`;
}
function buildExtractiveAnswer(chunks, opts) {
    const maxChunks = opts?.maxChunks ?? 2;
    const maxChars = opts?.maxChars ?? 3500;
    const top = chunks.slice(0, maxChunks);
    const answer = truncateAtSentence(top
        .map((c) => c.textEn.trim())
        .filter(Boolean)
        .join('\n\n'), maxChars);
    return {
        answer,
        used_chunk_ids: top.map((c) => c.id),
    };
}
//# sourceMappingURL=extractive.js.map