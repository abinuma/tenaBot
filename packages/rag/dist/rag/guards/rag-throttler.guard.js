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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RagThrottlerGuard = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const core_1 = require("@nestjs/core");
const throttler_1 = require("@nestjs/throttler");
const THROTTLER_NAME = 'rag-user';
const DEFAULT_TTL_MS = 60_000;
const DEFAULT_LIMIT = 20;
let RagThrottlerGuard = class RagThrottlerGuard extends throttler_1.ThrottlerGuard {
    constructor(options, storageService, reflector, config) {
        super(options, storageService, reflector);
        this.config = config;
    }
    async canActivate(context) {
        if (context.getType() !== 'http')
            return true;
        if (!this.commonOptions)
            await this.onModuleInit();
        const ttl = positiveInt(this.config.get('RAG_ASK_THROTTLE_TTL_MS'), DEFAULT_TTL_MS);
        const limit = positiveInt(this.config.get('RAG_ASK_THROTTLE_LIMIT'), DEFAULT_LIMIT);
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
    async getTracker(req) {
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
};
exports.RagThrottlerGuard = RagThrottlerGuard;
exports.RagThrottlerGuard = RagThrottlerGuard = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, throttler_1.InjectThrottlerOptions)()),
    __param(1, (0, throttler_1.InjectThrottlerStorage)()),
    __metadata("design:paramtypes", [Object, Object, core_1.Reflector,
        config_1.ConfigService])
], RagThrottlerGuard);
function positiveInt(raw, fallback) {
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}
//# sourceMappingURL=rag-throttler.guard.js.map