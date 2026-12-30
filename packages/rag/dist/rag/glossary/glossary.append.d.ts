export type GlossaryEntry = {
    canonicalEn: string;
    synonymsEn: string[];
};
export declare const GLOSSARY_APPEND_CAP = 8;
export declare function appendGlossaryTerms(faithfulEn: string, entries: GlossaryEntry[], cap?: number): {
    retrievalQuery: string;
    appended: string[];
};
