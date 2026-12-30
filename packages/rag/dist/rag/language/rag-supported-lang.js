"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RAG_UNSUPPORTED_LANG_CODES = void 0;
exports.isRagUnsupportedLanguageCode = isRagUnsupportedLanguageCode;
exports.RAG_UNSUPPORTED_LANG_CODES = new Set(['wal', 'hdy', 'ktb', 'sid']);
function isRagUnsupportedLanguageCode(code) {
    if (!code)
        return false;
    return exports.RAG_UNSUPPORTED_LANG_CODES.has(code.trim().toLowerCase());
}
//# sourceMappingURL=rag-supported-lang.js.map