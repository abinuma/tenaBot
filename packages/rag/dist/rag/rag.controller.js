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
exports.RagController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const rag_ask_dto_1 = require("./dto/rag-ask.dto");
const rag_throttler_guard_1 = require("./guards/rag-throttler.guard");
const rag_service_1 = require("./rag.service");
let RagController = class RagController {
    constructor(ragService) {
        this.ragService = ragService;
    }
    async ask(dto, subjectHeader, req) {
        const subjectId = resolveSubjectId(subjectHeader, req);
        return this.ragService.ask(subjectId, dto);
    }
};
exports.RagController = RagController;
__decorate([
    (0, common_1.Post)('ask'),
    (0, common_1.UseGuards)(rag_throttler_guard_1.RagThrottlerGuard),
    (0, swagger_1.ApiHeader)({
        name: 'x-rag-subject-id',
        required: false,
        description: 'Stable caller id from the host auth system. Used for throttle and sticky safety.',
    }),
    (0, swagger_1.ApiOperation)({
        summary: 'Ask RAG',
        description: 'Hybrid retrieval + Gemini grounded answer. Host app should wrap this route with its own auth. Disabled unless RAG_ASK_ENABLED=true. Unsupported langs wal|hdy|ktb|sid return 403.',
    }),
    (0, swagger_1.ApiResponse)({ status: 200, type: rag_ask_dto_1.RagAskResponseDto }),
    (0, swagger_1.ApiResponse)({ status: 403, description: 'Unsupported language' }),
    (0, swagger_1.ApiResponse)({ status: 503, description: 'RAG_ASK_ENABLED off' }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Headers)('x-rag-subject-id')),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [rag_ask_dto_1.RagAskRequestDto, Object, Object]),
    __metadata("design:returntype", Promise)
], RagController.prototype, "ask", null);
exports.RagController = RagController = __decorate([
    (0, swagger_1.ApiTags)('RAG'),
    (0, common_1.Controller)('rag'),
    __metadata("design:paramtypes", [rag_service_1.RagService])
], RagController);
function resolveSubjectId(header, req) {
    const fromHeader = header?.trim();
    if (fromHeader)
        return fromHeader;
    const fromUser = req.user?.id ?? req.user?.sub;
    if (typeof fromUser === 'string' && fromUser.trim())
        return fromUser.trim();
    const ip = req.ip ?? req.socket?.remoteAddress ?? 'anonymous';
    return `ip:${ip}`;
}
//# sourceMappingURL=rag.controller.js.map