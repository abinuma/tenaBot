import { PrismaService } from '../../prisma/prisma.service';
export type StickyRefuseKind = 'emergency' | 'dosage_intent';
export declare class StickySafetyStore {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    markNoRenew(userId: string, kind: StickyRefuseKind, ttlMs?: number): Promise<void>;
    peek(userId: string): Promise<StickyRefuseKind | null>;
    markBackground(userId: string, kind: StickyRefuseKind): void;
}
