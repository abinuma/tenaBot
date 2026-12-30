"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RagModule = void 0;
const common_1 = require("@nestjs/common");
const prisma_module_1 = require("../prisma/prisma.module");
const sticky_safety_1 = require("./cache/sticky-safety");
const gemini_client_1 = require("./gemini/gemini.client");
const glossary_service_1 = require("./glossary/glossary.service");
const rag_throttler_guard_1 = require("./guards/rag-throttler.guard");
const rag_controller_1 = require("./rag.controller");
const rag_service_1 = require("./rag.service");
const rrf_service_1 = require("./retrieval/rrf.service");
let RagModule = class RagModule {
};
exports.RagModule = RagModule;
exports.RagModule = RagModule = __decorate([
    (0, common_1.Module)({
        imports: [prisma_module_1.PrismaModule],
        controllers: [rag_controller_1.RagController],
        providers: [
            rag_service_1.RagService,
            gemini_client_1.GeminiClient,
            glossary_service_1.GlossaryService,
            rrf_service_1.RrfRetrievalService,
            sticky_safety_1.StickySafetyStore,
            rag_throttler_guard_1.RagThrottlerGuard,
        ],
        exports: [rag_service_1.RagService],
    })
], RagModule);
//# sourceMappingURL=rag.module.js.map