import { PrismaService } from '../../prisma/prisma.service';
import { GeminiClient } from '../gemini/gemini.client';
import type { RagTradition } from '../tradition/map-tradition';
export declare const FUSED_TOP_RERANK = 8;
export type RetrievedChunk = {
    id: string;
    documentId: string;
    textEn: string;
    section: string | null;
    page: number | null;
    domain: string;
    tradition: string | null;
    title: string;
    sourceFile: string | null;
    version: number;
    rrfScore: number;
};
export type HybridRetrieveResult = {
    chunks: RetrievedChunk[];
    faithfulBestDistance: number | null;
    originalBestDistance: number | null;
    topRrfScore: number;
    aIntersectCCount: number;
    legAIds: string[];
    legCIds: string[];
    includedOriginalLeg: boolean;
    originalLegMirrored: boolean;
};
export declare class RrfRetrievalService {
    private readonly prisma;
    private readonly gemini;
    private readonly logger;
    constructor(prisma: PrismaService, gemini: GeminiClient);
    hybridRetrieve(params: {
        domain: 'clinical' | 'religion';
        tradition: RagTradition | null;
        faithfulTranslation: string;
        retrievalQuery: string;
        originalQuery: string;
        includeOriginalLeg?: boolean;
        fusedTop?: number;
    }): Promise<HybridRetrieveResult>;
    private vectorLeg;
    private ftsLeg;
}
export declare function buildOrTsQuery(text: string): string | null;
