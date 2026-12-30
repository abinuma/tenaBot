import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

const logger = new Logger('PrismaService');

/**
 * Minimal Prisma wrapper for the RAG export.
 * If the host Nest app already has PrismaService, point RagModule imports at that
 * module instead and delete this folder.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
    logger.log('Database connection ready');
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
