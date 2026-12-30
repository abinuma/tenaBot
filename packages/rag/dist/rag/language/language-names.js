"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.languageDisplayName = languageDisplayName;
const NAMES = {
    en: 'English',
    eng: 'English',
    am: 'Amharic',
    or: 'Afaan Oromo',
    ar: 'Arabic',
    ti: 'Tigrinya',
    so: 'Somali',
    aa: 'Afar',
    fr: 'French',
};
function languageDisplayName(code) {
    const key = (code ?? '').trim().toLowerCase();
    if (!key)
        return 'English';
    return NAMES[key] ?? key;
}
//# sourceMappingURL=language-names.js.map