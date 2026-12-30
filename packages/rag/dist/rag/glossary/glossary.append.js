"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GLOSSARY_APPEND_CAP = void 0;
exports.appendGlossaryTerms = appendGlossaryTerms;
exports.GLOSSARY_APPEND_CAP = 8;
function appendGlossaryTerms(faithfulEn, entries, cap = exports.GLOSSARY_APPEND_CAP) {
    const haystack = (faithfulEn ?? '').toLowerCase();
    if (!haystack.trim() || entries.length === 0) {
        return { retrievalQuery: faithfulEn ?? '', appended: [] };
    }
    const phrases = [];
    for (const e of entries) {
        phrases.push({ phrase: e.canonicalEn.toLowerCase(), canonical: e.canonicalEn });
        for (const syn of e.synonymsEn ?? []) {
            if (syn?.trim()) {
                phrases.push({ phrase: syn.toLowerCase().trim(), canonical: e.canonicalEn });
            }
        }
    }
    phrases.sort((a, b) => b.phrase.length - a.phrase.length);
    const matchedCanonicals = new Set();
    const usedSpans = [];
    const overlaps = (start, end) => usedSpans.some((s) => !(end <= s.start || start >= s.end));
    for (const { phrase, canonical } of phrases) {
        if (!phrase || matchedCanonicals.has(canonical))
            continue;
        let from = 0;
        while (from <= haystack.length - phrase.length) {
            const idx = haystack.indexOf(phrase, from);
            if (idx < 0)
                break;
            const end = idx + phrase.length;
            const boundaryOk = (idx === 0 || !/[a-z0-9]/i.test(haystack[idx - 1])) &&
                (end === haystack.length || !/[a-z0-9]/i.test(haystack[end]));
            if (boundaryOk && !overlaps(idx, end)) {
                matchedCanonicals.add(canonical);
                usedSpans.push({ start: idx, end });
                break;
            }
            from = idx + 1;
        }
    }
    const appended = [];
    for (const canonical of matchedCanonicals) {
        if (appended.length >= cap)
            break;
        const already = new RegExp(`\\b${escapeRegExp(canonical)}\\b`, 'i').test(faithfulEn);
        if (!already)
            appended.push(canonical);
    }
    const retrievalQuery = appended.length
        ? `${faithfulEn.trim()} ${appended.join(' ')}`.trim()
        : faithfulEn.trim();
    return { retrievalQuery, appended };
}
function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
//# sourceMappingURL=glossary.append.js.map