import type { Call1Result } from '../gemini/gemini.client';
import type { RetrievedChunk } from '../retrieval/rrf.service';
export declare function localCall1(query: string): Call1Result;
export declare function isEnglishLanguageCode(code: string | null | undefined): boolean;
export declare function shouldSkipCall1Llm(params: {
    languageCode: string;
    priorUserTurnCount: number;
    call1LlmEnabled?: boolean;
}): boolean;
export declare function shouldUseExtractiveAnswer(params: {
    generativeEnabled: boolean;
    languageCode: string;
}): boolean;
export declare function truncateAtSentence(text: string, maxChars: number): string;
export declare function buildExtractiveAnswer(chunks: RetrievedChunk[], opts?: {
    maxChunks?: number;
    maxChars?: number;
}): {
    answer: string;
    used_chunk_ids: string[];
};
