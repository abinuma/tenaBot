import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { StickySafetyStore } from './cache/sticky-safety';
import { GeminiClient } from './gemini/gemini.client';
import { GlossaryService } from './glossary/glossary.service';
import { RagThrottlerGuard } from './guards/rag-throttler.guard';
import { RagController } from './rag.controller';
import { RagService } from './rag.service';
import { RrfRetrievalService } from './retrieval/rrf.service';

@Module({
  imports: [PrismaModule],
  controllers: [RagController],
  providers: [
    RagService,
    GeminiClient,
    GlossaryService,
    RrfRetrievalService,
    StickySafetyStore,
    RagThrottlerGuard,
  ],
  exports: [RagService],
})
export class RagModule {}
