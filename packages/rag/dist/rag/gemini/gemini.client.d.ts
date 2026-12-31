import { ConfigService } from '@nestjs/config';
export type Call1Result = {
    faithfulTranslation: string;
    expansionTerms: string[];
};
export type Call2Result = {
    answer: string;
    used_chunk_ids: string[];
};
export declare class GeminiClient {
    private readonly config;
    private readonly logger;
    private readonly client;
    private readonly embedModel;
    private readonly flashModel;
    private readonly timeoutMs;
    private readonly maxAttempts;
    constructor(config: ConfigService);
    isConfigured(): boolean;
    embed(text: string): Promise<number[]>;
    call1Flash(params: {
        query: string;
        languageCode: string;
        priorUserTurns?: string[];
    }): Promise<Call1Result>;
    call2Generate(params: {
        questionEn: string;
        chunks: Array<{
            id: string;
            textEn: string;
        }>;
        responseLanguageCode: string;
        responseLanguageName?: string;
        strictScript?: boolean;
        requireCitations?: boolean;
    }): Promise<Call2Result>;
    call2CiteOnly(params: {
        answer: string;
        chunks: Array<{
            id: string;
            textEn: string;
        }>;
    }): Promise<string[]>;
    rerankChunks(params: {
        questionEn: string;
        chunks: Array<{
            id: string;
            textEn: string;
        }>;
    }): Promise<string[]>;
    verifyGroundedness(params: {
        answer: string;
        chunks: Array<{
            id: string;
            textEn: string;
        }>;
    }): Promise<{
        grounded: boolean;
        unsupportedSpans: string[];
    }>;
    private withTimeout;
}
export declare function buildCall2LanguageInstruction(params: {
    responseLanguageCode: string;
    responseLanguageName?: string;
    strictScript?: boolean;
}): string;
export declare function answerUsesAllowedScript(answer: string, languageCode: string): boolean;
