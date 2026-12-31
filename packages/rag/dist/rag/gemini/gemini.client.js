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
var GeminiClient_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GeminiClient = void 0;
exports.buildCall2LanguageInstruction = buildCall2LanguageInstruction;
exports.answerUsesAllowedScript = answerUsesAllowedScript;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const genai_1 = require("@google/genai");
const EMBED_DIM = 768;
const DEFAULT_EMBED_MODEL = 'gemini-embedding-2';
const DEFAULT_FLASH_MODEL = 'gemini-flash-lite-latest';
const DEFAULT_TIMEOUT_MS = 200_000;
const DEFAULT_MAX_ATTEMPTS = 3;
let GeminiClient = GeminiClient_1 = class GeminiClient {
    constructor(config) {
        this.config = config;
        this.logger = new common_1.Logger(GeminiClient_1.name);
        const key = this.config.get('GEMINI_API_KEY')?.trim();
        this.client = key ? new genai_1.GoogleGenAI({ apiKey: key }) : null;
        this.embedModel =
            this.config.get('GEMINI_EMBED_MODEL')?.trim() ||
                DEFAULT_EMBED_MODEL;
        this.flashModel =
            this.config.get('GEMINI_FLASH_MODEL')?.trim() ||
                DEFAULT_FLASH_MODEL;
        const timeout = Number(this.config.get('GEMINI_TIMEOUT_MS'));
        this.timeoutMs =
            Number.isFinite(timeout) && timeout > 0 ? timeout : DEFAULT_TIMEOUT_MS;
        const attempts = Number(this.config.get('GEMINI_MAX_ATTEMPTS'));
        this.maxAttempts =
            Number.isFinite(attempts) && attempts >= 1 && attempts <= 6
                ? Math.floor(attempts)
                : DEFAULT_MAX_ATTEMPTS;
        if (!key) {
            this.logger.warn('GEMINI_API_KEY missing — RAG Gemini calls will fail closed');
        }
        else {
            this.logger.log(`Gemini models embed=${this.embedModel} flash=${this.flashModel} timeoutMs=${this.timeoutMs} maxAttempts=${this.maxAttempts}`);
        }
    }
    isConfigured() {
        return this.client != null;
    }
    async embed(text) {
        if (!this.client)
            throw new Error('GEMINI_API_KEY not configured');
        const truncated = text.slice(0, 8000);
        const client = this.client;
        const res = await this.withTimeout((abortSignal) => client.models.embedContent({
            model: this.embedModel,
            contents: truncated,
            config: { outputDimensionality: EMBED_DIM, abortSignal },
        }), 'embed');
        const values = res.embeddings?.[0]?.values;
        if (!values || values.length !== EMBED_DIM) {
            throw new Error(`Unexpected embedding length ${values?.length ?? 0} (expected ${EMBED_DIM})`);
        }
        return l2Normalize(values);
    }
    async call1Flash(params) {
        if (!this.client)
            throw new Error('GEMINI_API_KEY not configured');
        const prior = params.priorUserTurns?.filter(Boolean).slice(-6).join('\n---\n') ?? '';
        const prompt = [
            'You rewrite health questions for retrieval. Be literal and deterministic.',
            'Return JSON only: faithfulTranslation (standalone English, faithful to meaning; if prior turns exist, resolve follow-ups into one standalone question), expansionTerms (0-8 English synonym/related terms for keyword search only — do not invent medical advice).',
            `User language code: ${params.languageCode}`,
            prior ? `Prior user turns:\n${prior}` : 'No prior turns.',
            `Current user query:\n${params.query}`,
        ].join('\n\n');
        const client = this.client;
        const result = await this.withTimeout((abortSignal) => client.models.generateContent({
            model: this.flashModel,
            contents: prompt,
            config: {
                abortSignal,
                responseMimeType: 'application/json',
                responseSchema: {
                    type: genai_1.Type.OBJECT,
                    properties: {
                        faithfulTranslation: { type: genai_1.Type.STRING },
                        expansionTerms: {
                            type: genai_1.Type.ARRAY,
                            items: { type: genai_1.Type.STRING },
                        },
                    },
                    required: ['faithfulTranslation', 'expansionTerms'],
                },
            },
        }), 'call1');
        const raw = result.text ?? '';
        const parsed = JSON.parse(raw);
        if (!parsed?.faithfulTranslation?.trim()) {
            throw new Error('Call1 missing faithfulTranslation');
        }
        return {
            faithfulTranslation: parsed.faithfulTranslation.trim(),
            expansionTerms: Array.isArray(parsed.expansionTerms)
                ? parsed.expansionTerms.map(String).filter(Boolean).slice(0, 8)
                : [],
        };
    }
    async call2Generate(params) {
        if (!this.client)
            throw new Error('GEMINI_API_KEY not configured');
        const corpus = params.chunks
            .map((c) => `[chunk_id=${c.id}]\n${c.textEn}`)
            .join('\n\n---\n\n');
        const allowedIds = params.chunks.map((c) => c.id).filter(Boolean);
        const idList = allowedIds.length
            ? allowedIds.join(', ')
            : '(none)';
        const prompt = [
            'Answer ONLY using the provided chunks. Do not invent facts, dosages, or citations.',
            'Do not use outside medical knowledge, memorized guidelines, or general web facts that are not in the chunks.',
            'Do not invent numbers, percentages, drug doses (mg/mcg/ml), pill counts, or timelines unless they appear in the chunks.',
            'If the chunks do not contain enough information to answer faithfully, say briefly that the available material does not cover that clearly — do not fill gaps with guesses.',
            'Return JSON: answer (plain text for the user), used_chunk_ids (array of chunk_id values from the chunks below that support the answer).',
            `Allowed chunk_id values (copy exactly, do not invent): ${idList}.`,
            'Whenever the answer uses any fact from the chunks, used_chunk_ids MUST include at least one id from that allowed list.',
            'Only use empty used_chunk_ids when you truly cannot ground any sentence in the chunks.',
            params.requireCitations
                ? 'CRITICAL RETRY: Your previous response omitted used_chunk_ids. If the answer is grounded in the chunks, used_chunk_ids MUST be a non-empty subset of the allowed list. Copy ids exactly.'
                : '',
            buildCall2LanguageInstruction({
                responseLanguageCode: params.responseLanguageCode,
                responseLanguageName: params.responseLanguageName,
                strictScript: params.strictScript,
            }),
            `Question:\n${params.questionEn}`,
            `Chunks:\n${corpus}`,
        ]
            .filter(Boolean)
            .join('\n\n');
        const client = this.client;
        const result = await this.withTimeout((abortSignal) => client.models.generateContent({
            model: this.flashModel,
            contents: prompt,
            config: {
                abortSignal,
                responseMimeType: 'application/json',
                responseSchema: {
                    type: genai_1.Type.OBJECT,
                    properties: {
                        answer: { type: genai_1.Type.STRING },
                        used_chunk_ids: {
                            type: genai_1.Type.ARRAY,
                            items: { type: genai_1.Type.STRING },
                        },
                    },
                    required: ['answer', 'used_chunk_ids'],
                },
            },
        }), 'call2');
        const raw = result.text ?? '';
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed.answer !== 'string') {
            throw new Error('Call2 invalid JSON');
        }
        return {
            answer: parsed.answer.trim(),
            used_chunk_ids: Array.isArray(parsed.used_chunk_ids)
                ? parsed.used_chunk_ids.map(String)
                : [],
        };
    }
    async call2CiteOnly(params) {
        if (!this.client)
            throw new Error('GEMINI_API_KEY not configured');
        const allowedIds = params.chunks.map((c) => c.id).filter(Boolean);
        const idList = allowedIds.length ? allowedIds.join(', ') : '(none)';
        const corpus = params.chunks
            .map((c) => `[chunk_id=${c.id}]\n${c.textEn}`)
            .join('\n\n---\n\n');
        const prompt = [
            'You assign citations only. Do not change or rewrite the answer.',
            'Return JSON: used_chunk_ids (array of chunk_id strings from the allowed list that support the answer).',
            `Allowed chunk_id values (copy exactly): ${idList}.`,
            'Include every chunk that supports any factual sentence in the answer. Prefer precision over recall.',
            'If nothing in the chunks supports the answer, return an empty array.',
            `Answer:\n${params.answer}`,
            `Chunks:\n${corpus}`,
        ].join('\n\n');
        const client = this.client;
        const result = await this.withTimeout((abortSignal) => client.models.generateContent({
            model: this.flashModel,
            contents: prompt,
            config: {
                abortSignal,
                responseMimeType: 'application/json',
                responseSchema: {
                    type: genai_1.Type.OBJECT,
                    properties: {
                        used_chunk_ids: {
                            type: genai_1.Type.ARRAY,
                            items: { type: genai_1.Type.STRING },
                        },
                    },
                    required: ['used_chunk_ids'],
                },
            },
        }), 'call2b-cite');
        const raw = result.text ?? '';
        const parsed = JSON.parse(raw);
        const allowed = new Set(allowedIds);
        if (!Array.isArray(parsed?.used_chunk_ids))
            return [];
        return [
            ...new Set(parsed.used_chunk_ids.map(String).filter((id) => allowed.has(id))),
        ];
    }
    async rerankChunks(params) {
        if (!this.client)
            throw new Error('GEMINI_API_KEY not configured');
        if (params.chunks.length === 0)
            return [];
        const allowedIds = params.chunks.map((c) => c.id);
        const idList = allowedIds.join(', ');
        const corpus = params.chunks
            .map((c, i) => `[rank_hint=${i + 1}][chunk_id=${c.id}]\n${c.textEn.slice(0, 1200)}`)
            .join('\n\n---\n\n');
        const prompt = [
            'Re-rank the chunks by relevance to the question for grounded answering.',
            'Return JSON: ordered_chunk_ids — every allowed id exactly once, best-first.',
            `Allowed chunk_id values (use each exactly once): ${idList}.`,
            `Question:\n${params.questionEn}`,
            `Chunks:\n${corpus}`,
        ].join('\n\n');
        const client = this.client;
        const result = await this.withTimeout((abortSignal) => client.models.generateContent({
            model: this.flashModel,
            contents: prompt,
            config: {
                abortSignal,
                responseMimeType: 'application/json',
                responseSchema: {
                    type: genai_1.Type.OBJECT,
                    properties: {
                        ordered_chunk_ids: {
                            type: genai_1.Type.ARRAY,
                            items: { type: genai_1.Type.STRING },
                        },
                    },
                    required: ['ordered_chunk_ids'],
                },
            },
        }), 'rerank');
        const raw = result.text ?? '';
        const parsed = JSON.parse(raw);
        const allowed = new Set(allowedIds);
        const ordered = Array.isArray(parsed?.ordered_chunk_ids)
            ? parsed.ordered_chunk_ids.map(String).filter((id) => allowed.has(id))
            : [];
        const seen = new Set(ordered);
        for (const id of allowedIds) {
            if (!seen.has(id))
                ordered.push(id);
        }
        return ordered;
    }
    async verifyGroundedness(params) {
        if (!this.client)
            throw new Error('GEMINI_API_KEY not configured');
        const answerTrim = params.answer.slice(0, 2500);
        const corpus = params.chunks
            .slice(0, 5)
            .map((c) => `[chunk_id=${c.id}]\n${c.textEn.slice(0, 1800)}`)
            .join('\n\n---\n\n');
        const prompt = [
            'You are a groundedness checker for a medical/faith RAG system.',
            'Chunks are English source text. The answer may be English OR a faithful translation into another language.',
            'Mark grounded=true when the answer meaning is supported by the chunks (including paraphrase, summary, or translation).',
            'Mark grounded=false only for invented medical facts, dosages, numeric claims, or contradictions not present in the chunks.',
            'Do NOT fail solely because the answer language differs from English chunks, or for minor wording/style differences.',
            'When unsure whether a translated phrase matches chunk meaning, prefer grounded=true.',
            'Return JSON: grounded (boolean), unsupported_spans (array of short answer substrings not supported; empty if grounded).',
            `Answer:\n${answerTrim}`,
            `Chunks:\n${corpus}`,
        ].join('\n\n');
        const client = this.client;
        const result = await this.withTimeout((abortSignal) => client.models.generateContent({
            model: this.flashModel,
            contents: prompt,
            config: {
                abortSignal,
                responseMimeType: 'application/json',
                responseSchema: {
                    type: genai_1.Type.OBJECT,
                    properties: {
                        grounded: { type: genai_1.Type.BOOLEAN },
                        unsupported_spans: {
                            type: genai_1.Type.ARRAY,
                            items: { type: genai_1.Type.STRING },
                        },
                    },
                    required: ['grounded', 'unsupported_spans'],
                },
            },
        }), 'nli');
        const raw = result.text ?? '';
        const parsed = JSON.parse(raw);
        return {
            grounded: parsed?.grounded === true,
            unsupportedSpans: Array.isArray(parsed?.unsupported_spans)
                ? parsed.unsupported_spans.map(String).slice(0, 8)
                : [],
        };
    }
    async withTimeout(run, label) {
        const maxAttempts = this.maxAttempts;
        let lastErr;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            const controller = new AbortController();
            let timer;
            try {
                return await Promise.race([
                    run(controller.signal),
                    new Promise((_, reject) => {
                        timer = setTimeout(() => {
                            controller.abort();
                            reject(new Error(`Gemini ${label} timed out after ${this.timeoutMs}ms`));
                        }, this.timeoutMs);
                    }),
                ]);
            }
            catch (err) {
                lastErr = err;
                const msg = err instanceof Error ? err.message : String(err);
                const retryable = /\b503\b/.test(msg) ||
                    /\b429\b/.test(msg) ||
                    /high demand/i.test(msg) ||
                    /RESOURCE_EXHAUSTED/i.test(msg) ||
                    /UNAVAILABLE/i.test(msg) ||
                    /ECONNRESET/i.test(msg) ||
                    /fetch failed/i.test(msg) ||
                    /timed out/i.test(msg);
                if (!retryable || attempt === maxAttempts)
                    break;
                const quota = /exceeded your current quota/i.test(msg) ||
                    /RESOURCE_EXHAUSTED/i.test(msg);
                if (quota &&
                    (label === 'nli' || label === 'rerank' || label === 'call2b-cite')) {
                    break;
                }
                const highDemand = /\b503\b/.test(msg) || /high demand/i.test(msg);
                const delayMs = quota
                    ? Math.min(15_000, 3_000 * 2 ** (attempt - 1))
                    : highDemand
                        ? Math.min(10_000, 1_500 * 2 ** (attempt - 1))
                        : Math.min(5_000, 750 * 2 ** (attempt - 1));
                this.logger.warn(`Gemini ${label} attempt ${attempt}/${maxAttempts} failed (${msg.slice(0, 120)}); retry in ${delayMs}ms`);
                await new Promise((r) => setTimeout(r, delayMs));
            }
            finally {
                if (timer)
                    clearTimeout(timer);
            }
        }
        throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
    }
};
exports.GeminiClient = GeminiClient;
exports.GeminiClient = GeminiClient = GeminiClient_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], GeminiClient);
function buildCall2LanguageInstruction(params) {
    const code = (params.responseLanguageCode || 'en').trim() || 'en';
    const name = params.responseLanguageName?.trim();
    const label = name ? `${name} (code: ${code})` : code;
    const codeLower = code.toLowerCase();
    const mustNative = codeLower === 'am' || codeLower === 'ti'
        ? 'Use Geʽez/Ethiopic script (not Latin transliteration, not English).'
        : codeLower === 'ar'
            ? 'Use Arabic script (not English).'
            : codeLower === 'or' || codeLower === 'so' || codeLower === 'aa'
                ? `Write natural ${label} wording; do not leave the answer in English.`
                : 'Do not answer in English unless the user language code is en.';
    const scriptRule = codeLower === 'am' || codeLower === 'ti'
        ? 'Use only Ethiopic/Geʽez characters plus ordinary punctuation, spaces, and digits. Never use Arabic, Latin, Chinese, Cyrillic, or any other script.'
        : codeLower === 'en' || codeLower === 'or' || codeLower === 'om' || codeLower === 'so'
            ? 'Use only Latin characters plus ordinary punctuation, spaces, and digits. Never use Arabic, Ethiopic, Chinese, Cyrillic, or any other script.'
            : 'Use only characters from the selected language script plus ordinary punctuation, spaces, and digits. Never mix scripts.';
    return [
        `CRITICAL: The "answer" field MUST be written entirely in the user's language: ${label}.`,
        mustNative,
        scriptRule,
        params.strictScript ? 'CRITICAL RETRY: The previous answer used an invalid script. Rewrite the entire answer using only the allowed script.' : '',
        'The chunks are English; translate/synthesize faithfully into that language only.',
        'Do not invent facts, dosages, numbers, or citations; keep medical meaning accurate and grounded in the chunks.',
        'If the chunks are insufficient, say so briefly in the user language — do not pad with ungrounded advice.',
        'If you cannot write in that language, still attempt it — never default the whole answer to English.',
    ].join(' ');
}
function answerUsesAllowedScript(answer, languageCode) {
    const code = (languageCode || 'en').trim().toLowerCase();
    const allowed = code === 'am' || code === 'ti' ? 'Ethiopic' : 'Latin';
    const pattern = allowed === 'Ethiopic'
        ? /^[\p{Script=Ethiopic}\p{Script=Common}\p{Script=Inherited}\s]*$/u
        : /^[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}\s]*$/u;
    return pattern.test(answer ?? '');
}
function l2Normalize(values) {
    let sum = 0;
    for (const v of values)
        sum += v * v;
    const n = Math.sqrt(sum);
    if (!n || !Number.isFinite(n))
        return values;
    return values.map((v) => v / n);
}
//# sourceMappingURL=gemini.client.js.map