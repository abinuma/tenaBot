import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { StickySafetyStore } from './cache/sticky-safety';
import { RagAskRequestDto, RagAskResponseDto } from './dto/rag-ask.dto';
import { GeminiClient } from './gemini/gemini.client';
import { GlossaryService } from './glossary/glossary.service';
import { RrfRetrievalService } from './retrieval/rrf.service';
export declare class RagService {
    private readonly prisma;
    private readonly config;
    private readonly gemini;
    private readonly glossary;
    private readonly retrieval;
    private readonly stickySafety;
    private readonly logger;
    private readonly call1Cache;
    constructor(prisma: PrismaService, config: ConfigService, gemini: GeminiClient, glossary: GlossaryService, retrieval: RrfRetrievalService, stickySafety: StickySafetyStore);
    isAskEnabled(): boolean;
    private isGenerativeAnswerEnabled;
    private isCall1LlmEnabled;
    private isCitationAutofillEnabled;
    private isRerankEnabled;
    private isNliEnabled;
    ask(userId: string, dto: RagAskRequestDto): Promise<RagAskResponseDto>;
    private refuse;
    private emergency;
    private refuseCopy;
    private scriptValidationRefusal;
}
