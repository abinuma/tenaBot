import { ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerStorage,
} from '@nestjs/throttler';

const THROTTLER_NAME = 'rag-user';
const DEFAULT_TTL_MS = 60_000;
const DEFAULT_LIMIT = 20;

/**
 * Per-subject limit for POST /rag/ask. Host auth may set req.user.id.
 *
 * Uses its own named bucket instead of @Throttle so the global AppThrottlerGuard keeps the
 * app-wide per-IP default on this route rather than inheriting the stricter RAG limit
 * (which would make users behind one NAT share 20/min).
 */
@Injectable()
export class RagThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storageService: ThrottlerStorage,
    reflector: Reflector,
    private readonly config: ConfigService,
  ) {
    super(options, storageService, reflector);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType<string>() !== 'http') return true;
    if (!this.commonOptions) await this.onModuleInit();

    const ttl = positiveInt(
      this.config.get<string>('RAG_ASK_THROTTLE_TTL_MS'),
      DEFAULT_TTL_MS,
    );
    const limit = positiveInt(
      this.config.get<string>('RAG_ASK_THROTTLE_LIMIT'),
      DEFAULT_LIMIT,
    );

    return this.handleRequest({
      context,
      limit,
      ttl,
      blockDuration: ttl,
      throttler: { name: THROTTLER_NAME, limit, ttl },
      getTracker: (req) => this.getTracker(req),
      generateKey: (ctx, tracker, name) => this.generateKey(ctx, tracker, name),
    });
  }

  protected async getTracker(req: Record<string, any>): Promise<string> {
    const header = req?.headers?.['x-rag-subject-id'];
    if (typeof header === 'string' && header.trim()) {
      return `rag:subject:${header.trim()}`;
    }
    const userId = req?.user?.id ?? req?.user?.sub;
    if (typeof userId === 'string' && userId.length > 0) {
      return `rag:subject:${userId}`;
    }
    return `rag:ip:${req?.ip ?? req?.socket?.remoteAddress ?? 'unknown'}`;
  }
}

function positiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}
