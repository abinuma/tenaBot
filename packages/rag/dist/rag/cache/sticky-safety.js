"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var StickySafetyStore_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StickySafetyStore = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const DEFAULT_TTL_MS = 15 * 60 * 1000;
const RANK = {
    dosage_intent: 1,
    emergency: 2,
};
let StickySafetyStore = StickySafetyStore_1 = class StickySafetyStore {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(StickySafetyStore_1.name);
    }
    async markNoRenew(userId, kind, ttlMs = DEFAULT_TTL_MS) {
        const existing = await this.peek(userId);
        if (existing && RANK[existing] >= RANK[kind])
            return;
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
    async peek(userId) {
        const row = await this.prisma.ragStickySafety.findUnique({
            where: { userId },
        });
        if (!row)
            return null;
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
    markBackground(userId, kind) {
        void this.markNoRenew(userId, kind).catch((err) => {
            this.logger.warn(`sticky mark failed: ${err.message?.slice(0, 80)}`);
        });
    }
};
exports.StickySafetyStore = StickySafetyStore;
exports.StickySafetyStore = StickySafetyStore = StickySafetyStore_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], StickySafetyStore);
//# sourceMappingURL=sticky-safety.js.map