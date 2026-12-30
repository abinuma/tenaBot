export declare function detectAnswerLanguageCode(params: {
    query: string;
    selectedCode?: string | null;
}): string | null;
export declare function normalizeLanguageCode(code: string | null | undefined): string;
export declare function resolveAnswerLanguageCode(params: {
    query: string;
    selectedCode: string | null | undefined;
}): string;
