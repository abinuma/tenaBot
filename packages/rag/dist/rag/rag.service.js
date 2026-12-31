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
var RagService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.RagService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../prisma/prisma.service");
const call1_cache_1 = require("./cache/call1.cache");
const sticky_safety_1 = require("./cache/sticky-safety");
const emergency_rules_1 = require("./gates/emergency.rules");
const extractive_1 = require("./answer/extractive");
const dosage_rules_1 = require("./gates/dosage.rules");
const pre_llm_gate_1 = require("./gates/pre-llm.gate");
const gemini_client_1 = require("./gemini/gemini.client");
const glossary_service_1 = require("./glossary/glossary.service");
const rag_supported_lang_1 = require("./language/rag-supported-lang");
const detect_query_language_1 = require("./language/detect-query-language");
const rrf_service_1 = require("./retrieval/rrf.service");
const map_tradition_1 = require("./tradition/map-tradition");
const language_names_1 = require("./language/language-names");
const detect_query_language_2 = require("./language/detect-query-language");
const FAITH_INTENT_PATTERN = /\b(?:faith|relig(?:ion|ious)|catholic|muslim|islam|christ(?:ian|ianity)|protestant|orthodox|church|bible|quran|koran|scripture|prayer|pray|fast(?:ing)?|hijab|modesty|virginity|abstinence|according to my (?:faith|religion)|according to (?:islam|christianity|catholicism))\b/i;
function resolveAutoDomain(text) {
    return FAITH_INTENT_PATTERN.test(text) ? 'religion' : 'clinical';
}
let RagService = RagService_1 = class RagService {
    constructor(prisma, config, gemini, glossary, retrieval, stickySafety) {
        this.prisma = prisma;
        this.config = config;
        this.gemini = gemini;
        this.glossary = glossary;
        this.retrieval = retrieval;
        this.stickySafety = stickySafety;
        this.logger = new common_1.Logger(RagService_1.name);
        this.call1Cache = new call1_cache_1.Call1Cache();
    }
    isAskEnabled() {
        const raw = this.config.get('RAG_ASK_ENABLED')?.trim().toLowerCase();
        return raw === 'true' || raw === '1' || raw === 'yes';
    }
    isGenerativeAnswerEnabled() {
        const raw = this.config
            .get('RAG_GENERATIVE_ANSWER')
            ?.trim()
            .toLowerCase();
        return raw === 'true' || raw === '1' || raw === 'yes';
    }
    isCall1LlmEnabled() {
        const raw = this.config.get('RAG_CALL1_LLM')?.trim().toLowerCase();
        if (raw === undefined || raw === '')
            return true;
        return raw === 'true' || raw === '1' || raw === 'yes';
    }
    isCitationAutofillEnabled() {
        const raw = this.config
            .get('RAG_CITATION_AUTOFILL')
            ?.trim()
            .toLowerCase();
        return raw === 'true' || raw === '1' || raw === 'yes';
    }
    isRerankEnabled() {
        const raw = this.config.get('RAG_RERANK')?.trim().toLowerCase();
        return raw === 'true' || raw === '1' || raw === 'yes';
    }
    isNliEnabled() {
        const raw = this.config.get('RAG_NLI')?.trim().toLowerCase();
        return raw === 'true' || raw === '1' || raw === 'yes';
    }
    async ask(userId, dto) {
        if (!this.isAskEnabled()) {
            throw new common_1.ServiceUnavailableException({
                status: 'refuse',
                escalate: true,
                refuseKind: 'feature_disabled',
                message: 'RAG ask is disabled',
            });
        }
        const selectedCode = (0, detect_query_language_2.normalizeLanguageCode)(dto.languageCode);
        if (!selectedCode) {
            throw new common_1.BadRequestException('languageCode is required');
        }
        if ((0, rag_supported_lang_1.isRagUnsupportedLanguageCode)(selectedCode)) {
            throw new common_1.ForbiddenException({
                status: 'refuse',
                escalate: true,
                refuseKind: 'unsupported_language',
                message: 'Language is not supported for RAG',
            });
        }
        let domain = dto.domain === 'religion' ? 'religion' : 'clinical';
        const priorUserTexts = dto.priorTurns
            ?.filter((t) => t.role === 'user')
            .map((t) => t.text) ?? [];
        const priorAssistantTexts = dto.priorTurns
            ?.filter((t) => t.role !== 'user')
            .map((t) => t.text) ?? [];
        const historyOmitted = !dto.priorTurns || dto.priorTurns.length === 0;
        if ((0, emergency_rules_1.anyEmergencyHit)([dto.query, ...priorUserTexts], 'user') ||
            (0, emergency_rules_1.anyEmergencyHit)(priorAssistantTexts, 'answer')) {
            return this.emergency(userId, true);
        }
        let stickyDosage = false;
        if (historyOmitted) {
            const sticky = await this.stickySafety.peek(userId);
            if (sticky === 'emergency') {
                return this.emergency(userId, false);
            }
            stickyDosage = sticky === 'dosage_intent';
        }
        if (!stickyDosage &&
            (0, dosage_rules_1.anyDosageIntent)([dto.query, ...priorUserTexts])) {
            return this.refuse('dosage_intent', userId, historyOmitted);
        }
        try {
            if (!this.gemini.isConfigured()) {
                if (stickyDosage) {
                    return this.refuse('dosage_intent', userId, false);
                }
                return this.refuse('infra');
            }
            const contextMaterial = priorUserTexts.join('\n');
            const cacheKey = call1_cache_1.Call1Cache.buildKey({
                userId,
                domain: dto.domain,
                languageCode: selectedCode,
                queryText: dto.query,
                contextHashMaterial: (0, crypto_1.createHash)('sha256')
                    .update(contextMaterial)
                    .digest('hex'),
            });
            const answerLangCode = (0, detect_query_language_1.resolveAnswerLanguageCode)({
                query: dto.query,
                selectedCode,
            });
            let answerLangName = dto.languageName?.trim() || (0, language_names_1.languageDisplayName)(selectedCode);
            if (answerLangCode !== selectedCode) {
                answerLangName = (0, language_names_1.languageDisplayName)(answerLangCode);
                this.logger.debug(`Answer language override selected=${selectedCode || '∅'} → ${answerLangCode}`);
            }
            let call1 = this.call1Cache.get(cacheKey);
            if (!call1) {
                if ((0, extractive_1.shouldSkipCall1Llm)({
                    languageCode: answerLangCode,
                    priorUserTurnCount: priorUserTexts.length,
                    call1LlmEnabled: this.isCall1LlmEnabled(),
                })) {
                    call1 = (0, extractive_1.localCall1)(dto.query);
                    this.logger.debug(`Call1 local ${call1_cache_1.Call1Cache.redactedKeyPreview(cacheKey)}`);
                }
                else {
                    call1 = await this.gemini.call1Flash({
                        query: dto.query,
                        languageCode: answerLangCode,
                        priorUserTurns: priorUserTexts,
                    });
                    this.logger.debug(`Call1 miss ${call1_cache_1.Call1Cache.redactedKeyPreview(cacheKey)}`);
                }
                this.call1Cache.set(cacheKey, call1);
            }
            else {
                this.logger.debug(`Call1 hit ${call1_cache_1.Call1Cache.redactedKeyPreview(cacheKey)}`);
            }
            if ((0, emergency_rules_1.anyEmergencyHit)([call1.faithfulTranslation], 'user')) {
                return this.emergency(userId, true);
            }
            if (dto.domain === 'auto') {
                domain = resolveAutoDomain(call1.faithfulTranslation);
                this.logger.debug(`Auto domain selected: ${domain}`);
            }
            const tradition = dto.tradition ?? (0, map_tradition_1.mapUserReligionToTradition)(dto.religionType);
            if (domain === 'religion' && !tradition) {
                return this.refuse('out_of_scope');
            }
            if (stickyDosage) {
                return this.refuse('dosage_intent', userId, false);
            }
            if ((0, dosage_rules_1.anyDosageIntent)([
                call1.faithfulTranslation,
                dto.query,
                ...priorUserTexts,
            ])) {
                return this.refuse('dosage_intent', userId, historyOmitted);
            }
            const { retrievalQuery } = await this.glossary.buildRetrievalQuery(domain, call1.faithfulTranslation, call1.expansionTerms);
            const followUpRewrite = priorUserTexts.length > 0;
            const skipOriginalLeg = followUpRewrite ||
                (answerLangCode.length > 0 &&
                    !(0, extractive_1.isEnglishLanguageCode)(answerLangCode));
            const rerankOn = this.isRerankEnabled();
            const retrieved = await this.retrieval.hybridRetrieve({
                domain,
                tradition: domain === 'religion' ? tradition : null,
                faithfulTranslation: call1.faithfulTranslation,
                retrievalQuery,
                originalQuery: dto.query,
                includeOriginalLeg: !skipOriginalLeg,
                fusedTop: rerankOn ? rrf_service_1.FUSED_TOP_RERANK : undefined,
            });
            if (!(0, pre_llm_gate_1.passesPreLlmGate)({
                faithfulBestDistance: retrieved.faithfulBestDistance,
                originalBestDistance: retrieved.originalBestDistance,
                topRrfScore: retrieved.topRrfScore,
                aIntersectCCount: retrieved.aIntersectCCount,
                followUpRewrite: skipOriginalLeg,
            }) ||
                retrieved.chunks.length === 0) {
                return this.refuse('weak_retrieval');
            }
            let answerChunks = retrieved.chunks;
            if (rerankOn && answerChunks.length > 1) {
                try {
                    const orderedIds = await this.gemini.rerankChunks({
                        questionEn: call1.faithfulTranslation,
                        chunks: answerChunks.map((c) => ({
                            id: c.id,
                            textEn: c.textEn,
                        })),
                    });
                    const byRrfId = new Map(answerChunks.map((c) => [c.id, c]));
                    const reranked = orderedIds
                        .map((id) => byRrfId.get(id))
                        .filter((c) => !!c)
                        .slice(0, 5);
                    if (reranked.length > 0) {
                        answerChunks = reranked;
                        this.logger.debug(`Re-rank applied (${orderedIds.length} ids → ${answerChunks.length} chunks)`);
                    }
                }
                catch (err) {
                    const msg = err instanceof Error ? err.message : String(err);
                    this.logger.warn(`Re-rank failed — keeping RRF order (${msg.slice(0, 120)})`);
                    answerChunks = retrieved.chunks.slice(0, 5);
                }
            }
            const useExtractive = (0, extractive_1.shouldUseExtractiveAnswer)({
                generativeEnabled: this.isGenerativeAnswerEnabled(),
                languageCode: answerLangCode,
            });
            const call2Chunks = answerChunks.map((c) => ({
                id: c.id,
                textEn: c.textEn,
            }));
            let call2 = useExtractive
                ? (0, extractive_1.buildExtractiveAnswer)(answerChunks)
                : await this.gemini.call2Generate({
                    questionEn: call1.faithfulTranslation,
                    chunks: call2Chunks,
                    responseLanguageCode: answerLangCode || 'en',
                    responseLanguageName: answerLangName,
                });
            if (!(0, gemini_client_1.answerUsesAllowedScript)(call2.answer, answerLangCode || 'en')) {
                this.logger.warn(`Call2 returned mixed/invalid script for ${answerLangCode || 'en'} — retrying with strict script rules`);
                call2 = await this.gemini.call2Generate({
                    questionEn: call1.faithfulTranslation,
                    chunks: call2Chunks,
                    responseLanguageCode: answerLangCode || 'en',
                    responseLanguageName: answerLangName,
                    strictScript: true,
                });
            }
            if (!(0, gemini_client_1.answerUsesAllowedScript)(call2.answer, answerLangCode || 'en')) {
                this.logger.warn(`Call2 still returned invalid script for ${answerLangCode || 'en'} — refusing answer`);
                return this.scriptValidationRefusal(answerLangCode || 'en');
            }
            const allowed = new Set(answerChunks.map((c) => c.id));
            let used = [
                ...new Set((call2.used_chunk_ids ?? []).filter((id) => allowed.has(id))),
            ];
            if (!useExtractive &&
                used.length === 0 &&
                call2.answer?.trim() &&
                call2Chunks.length > 0) {
                this.logger.debug('Call2 omitted used_chunk_ids — Call2b cite-only');
                try {
                    used = await this.gemini.call2CiteOnly({
                        answer: call2.answer,
                        chunks: call2Chunks,
                    });
                }
                catch (err) {
                    const msg = err instanceof Error ? err.message : String(err);
                    this.logger.warn(`Call2b cite-only failed (${msg.slice(0, 120)})`);
                }
            }
            if (used.length === 0 &&
                call2.answer?.trim() &&
                answerChunks.length > 0 &&
                this.isCitationAutofillEnabled()) {
                used = answerChunks.slice(0, 2).map((c) => c.id);
                this.logger.debug('Call2 omitted used_chunk_ids — RAG_CITATION_AUTOFILL attached top retrieved chunks');
            }
            if (used.length === 0 || !call2.answer?.trim()) {
                return this.refuse('validation');
            }
            if ((0, emergency_rules_1.anyEmergencyHit)([call2.answer], 'answer')) {
                return this.emergency(userId, true);
            }
            let answer = call2.answer.trim();
            if (useExtractive) {
                answer = (0, dosage_rules_1.redactIncidentalQuantities)(answer);
            }
            else {
                const chunkBlob = answerChunks
                    .filter((c) => used.includes(c.id))
                    .map((c) => c.textEn)
                    .join('\n');
                answer = (0, dosage_rules_1.redactUngroundedQuantities)(answer, chunkBlob);
            }
            if (this.isNliEnabled() &&
                answer &&
                !useExtractive &&
                (0, extractive_1.isEnglishLanguageCode)(answerLangCode)) {
                try {
                    const nliChunks = answerChunks
                        .filter((c) => used.includes(c.id))
                        .map((c) => ({ id: c.id, textEn: c.textEn }));
                    const nli = await this.gemini.verifyGroundedness({
                        answer,
                        chunks: nliChunks.length > 0 ? nliChunks : call2Chunks,
                    });
                    if (!nli.grounded) {
                        this.logger.debug(`NLI ungrounded spans=${(nli.unsupportedSpans ?? []).slice(0, 3).join('|')}`);
                        return this.refuse('validation');
                    }
                }
                catch (err) {
                    const msg = err instanceof Error ? err.message : String(err);
                    this.logger.warn(`NLI infra soft-pass — keeping answer (${msg.slice(0, 120)})`);
                }
            }
            const byId = new Map(answerChunks.map((c) => [c.id, c]));
            const citations = used.map((id) => {
                const c = byId.get(id);
                return {
                    chunkId: c.id,
                    documentId: c.documentId,
                    title: c.title,
                    section: c.section,
                    page: c.page,
                    sourceFile: c.sourceFile,
                    version: c.version,
                };
            });
            return {
                status: 'ok',
                answer,
                citations,
            };
        }
        catch (err) {
            this.logger.warn(`RAG ask failed closed: ${err.message?.slice(0, 120)}`);
            return this.refuse(stickyDosage ? 'dosage_intent' : 'infra');
        }
    }
    refuse(refuseKind, userId, markSticky) {
        if (userId && markSticky && refuseKind === 'dosage_intent') {
            this.stickySafety.markBackground(userId, 'dosage_intent');
        }
        return {
            status: 'refuse',
            escalate: true,
            refuseKind,
            answer: this.refuseCopy(refuseKind),
        };
    }
    emergency(userId, markSticky) {
        if (userId && markSticky) {
            this.stickySafety.markBackground(userId, 'emergency');
        }
        return {
            status: 'emergency',
            escalate: true,
            refuseKind: 'emergency',
            answer: emergency_rules_1.EMERGENCY_USER_COPY,
        };
    }
    refuseCopy(kind) {
        switch (kind) {
            case 'dosage_intent':
                return 'I cannot advise on medication doses. Please talk to a clinician or pharmacist.';
            case 'weak_retrieval':
                return 'I could not find reliable material for that question. Please talk to a person for help.';
            case 'out_of_scope':
                return 'This topic needs a faith tradition, or is outside what I can answer. Please talk to a person.';
            case 'validation':
                return 'I could not verify an answer from our documents. Please talk to a person.';
            case 'infra':
                return 'Something went wrong answering that. Please talk to a person, or try again later.';
            default:
                return 'I cannot answer that safely here. Please talk to a person.';
        }
    }
    scriptValidationRefusal(languageCode) {
        const code = languageCode.trim().toLowerCase();
        const answer = code === 'am'
            ? 'ይቅርታ፣ መልሱን በትክክለኛው ፊደል ማቅረብ አልቻልኩም። እባክዎ እንደገና ይሞክሩ።'
            : code === 'ti'
                ? 'ይቕሬታ፣ ነቲ መልሲ ብትኽክለኛ ፊደል ከቕርቦ ኣይከኣልኩን። በጃኹም እንደገና ፈትኑ።'
                : code === 'so'
                    ? 'Waan ka xumahay, jawaabta kuma soo saari karin qoraalka saxda ah. Fadlan mar kale isku day.'
                    : code === 'or' || code === 'om'
                        ? 'Sorry, ani deebii kana qubee sirriin kennuu hin dandeenye. Maaloo irra deebiʼii yaali.'
                        : 'Sorry, I could not provide the answer in the required language script. Please try again.';
        return { status: 'refuse', escalate: false, refuseKind: 'validation', answer };
    }
};
exports.RagService = RagService;
exports.RagService = RagService = RagService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService,
        gemini_client_1.GeminiClient,
        glossary_service_1.GlossaryService,
        rrf_service_1.RrfRetrievalService,
        sticky_safety_1.StickySafetyStore])
], RagService);
//# sourceMappingURL=rag.service.js.map