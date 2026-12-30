import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * DB-backed sticky refuse after crisis / dosage hits.
 * Shared across API replicas. Used only when the client omits priorTurns.
 * Repeated hits never renew TTL (avoids lockout loops); emergency outranks dosage.
 */
export type StickyRefuseKind = 'emergency' | 'dosage_intent';

const DEFAULT_TTL_MS = 15 * 60 * 1000;

const RANK: Record<StickyRefuseKind, number> = {
  dosage_intent: 1,
  emergency: 2,
};

@Injectable()
export class StickySafetyStore {
  private readonly logger = new Logger(StickySafetyStore.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Set sticky if none is active, or upgrade dosage_intent → emergency.
   * Same-or-lower kind on an active lock is a no-op (expiresAt is not refreshed).
   */
  async markNoRenew(
    userId: string,
    kind: StickyRefuseKind,
    ttlMs: number = DEFAULT_TTL_MS,
  ): Promise<void> {
    const existing = await this.peek(userId);
    if (existing && RANK[existing] >= RANK[kind]) return;
    const expiresAt = new Date(Date.now() + ttlMs);
    await this.prisma.ragStickySafety.upsert({
      where: { userId },
      create: { userId, kind, expiresAt },
      update: { kind, expiresAt },
    });
    void this.prisma.ragStickySafety
      .deleteMany({ where: { expiresAt: { lt: new Date() } } })
      .catch(() => undefined);
  }

  async peek(userId: string): Promise<StickyRefuseKind | null> {
    const row = await this.prisma.ragStickySafety.findUnique({
      where: { userId },
    });
    if (!row) return null;
    if (row.expiresAt.getTime() <= Date.now()) {
      await this.prisma.ragStickySafety
        .delete({ where: { userId } })
        .catch(() => undefined);
      return null;
    }
    if (row.kind !== 'emergency' && row.kind !== 'dosage_intent') {
      return null;
    }
    return row.kind;
  }

  /** Fire-and-forget mark — never throws to caller. */
  markBackground(userId: string, kind: StickyRefuseKind): void {
    void this.markNoRenew(userId, kind).catch((err) => {
      this.logger.warn(
        `sticky mark failed: ${(err as Error).message?.slice(0, 80)}`,
      );
    });
  }
}
