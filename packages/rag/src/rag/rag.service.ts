import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { Call1Cache } from './cache/call1.cache';
import { StickySafetyStore } from './cache/sticky-safety';
import {
  RagAskRequestDto,
  RagAskResponseDto,
  RagCitationDto,
} from './dto/rag-ask.dto';
import {
  anyEmergencyHit,
  EMERGENCY_USER_COPY,
} from './gates/emergency.rules';
import {
  buildExtractiveAnswer,
  isEnglishLanguageCode,
  localCall1,
  shouldSkipCall1Llm,
  shouldUseExtractiveAnswer,
} from './answer/extractive';
import {
  anyDosageIntent,
  redactIncidentalQuantities,
  redactUngroundedQuantities,
} from './gates/dosage.rules';
import { passesPreLlmGate } from './gates/pre-llm.gate';
import { answerUsesAllowedScript, GeminiClient } from './gemini/gemini.client';
import { GlossaryService } from './glossary/glossary.service';
import { isRagUnsupportedLanguageCode } from './language/rag-supported-lang';
import { resolveAnswerLanguageCode } from './language/detect-query-language';
import {
  FUSED_TOP_RERANK,
  RrfRetrievalService,
} from './retrieval/rrf.service';
import { mapUserReligionToTradition } from './tradition/map-tradition';
import { languageDisplayName } from './language/language-names';
import { normalizeLanguageCode } from './language/detect-query-language';

// The question is classified after Call1 has translated it into English. Keep
// this intentionally conservative: ordinary health questions stay clinical;
// religion is selected only when the user explicitly mentions faith/tradition.
const FAITH_INTENT_PATTERN = /\b(?:faith|relig(?:ion|ious)|catholic|muslim|islam|christ(?:ian|ianity)|protestant|orthodox|church|bible|quran|koran|scripture|prayer|pray|fast(?:ing)?|hijab|modesty|virginity|abstinence|according to my (?:faith|religion)|according to (?:islam|christianity|catholicism))\b/i;

function resolveAutoDomain(text: string): 'clinical' | 'religion' {
  return FAITH_INTENT_PATTERN.test(text) ? 'religion' : 'clinical';
}

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);
  private readonly call1Cache = new Call1Cache();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly gemini: GeminiClient,
    private readonly glossary: GlossaryService,
    private readonly retrieval: RrfRetrievalService,
    private readonly stickySafety: StickySafetyStore,
  ) {}

  isAskEnabled(): boolean {
    const raw = this.config.get<string>('RAG_ASK_ENABLED')?.trim().toLowerCase();
    return raw === 'true' || raw === '1' || raw === 'yes';
  }

  /**
   * When false (default), answer from retrieved chunks without Gemini Call2.
   * Set true to restore Call2 rewrite (slow on free-tier flash).
   */
  private isGenerativeAnswerEnabled(): boolean {
    const raw = this.config
      .get<string>('RAG_GENERATIVE_ANSWER')
      ?.trim()
      .toLowerCase();
    return raw === 'true' || raw === '1' || raw === 'yes';
  }

  /** Default true. false = EN-only local Call1; non-EN always forces Flash Call1. */
  private isCall1LlmEnabled(): boolean {
    const raw = this.config.get<string>('RAG_CALL1_LLM')?.trim().toLowerCase();
    if (raw === undefined || raw === '') return true;
    return raw === 'true' || raw === '1' || raw === 'yes';
  }

  /**
   * Fail-closed by default: empty Call2 used_chunk_ids → Call2b then validation refuse.
   * Set RAG_CITATION_AUTOFILL=true only for local lite-model evals.
   */
  private isCitationAutofillEnabled(): boolean {
    const raw = this.config
      .get<string>('RAG_CITATION_AUTOFILL')
      ?.trim()
      .toLowerCase();
    return raw === 'true' || raw === '1' || raw === 'yes';
  }

  private isRerankEnabled(): boolean {
    const raw = this.config.get<string>('RAG_RERANK')?.trim().toLowerCase();
    return raw === 'true' || raw === '1' || raw === 'yes';
  }

  private isNliEnabled(): boolean {
    const raw = this.config.get<string>('RAG_NLI')?.trim().toLowerCase();
    return raw === 'true' || raw === '1' || raw === 'yes';
  }

  async ask(userId: string, dto: RagAskRequestDto): Promise<RagAskResponseDto> {
    if (!this.isAskEnabled()) {
      throw new ServiceUnavailableException({
        status: 'refuse',
        escalate: true,
        refuseKind: 'feature_disabled',
        message: 'RAG ask is disabled',
      });
    }

    const selectedCode = normalizeLanguageCode(dto.languageCode);
    if (!selectedCode) {
      throw new BadRequestException('languageCode is required');
    }
    if (isRagUnsupportedLanguageCode(selectedCode)) {
      throw new ForbiddenException({
        status: 'refuse',
        escalate: true,
        refuseKind: 'unsupported_language',
        message: 'Language is not supported for RAG',
      });
    }

    let domain: 'clinical' | 'religion' =
      dto.domain === 'religion' ? 'religion' : 'clinical';

    const priorUserTexts =
      dto.priorTurns
        ?.filter((t) => t.role === 'user')
        .map((t) => t.text) ?? [];
    const priorAssistantTexts =
      dto.priorTurns
        ?.filter((t) => t.role !== 'user')
        .map((t) => t.text) ?? [];
    // Sticky is read only when client drops history — full history uses turn scans instead.
    // Emergency is always written (so a later history-less ask gets crisis copy, not dosage);
    // dosage is written only on history-less asks to avoid lockouts from one misfire.
    const historyOmitted = !dto.priorTurns || dto.priorTurns.length === 0;

    // Assistant turns hold grounded warning-sign copy → hard-crisis (answer) mode only
    if (
      anyEmergencyHit([dto.query, ...priorUserTexts], 'user') ||
      anyEmergencyHit(priorAssistantTexts, 'answer')
    ) {
      return this.emergency(userId, true);
    }

    let stickyDosage = false;
    if (historyOmitted) {
      const sticky = await this.stickySafety.peek(userId);
      if (sticky === 'emergency') {
        return this.emergency(userId, false); // already sticky — do not renew
      }
      stickyDosage = sticky === 'dosage_intent';
    }

    if (
      !stickyDosage &&
      anyDosageIntent([dto.query, ...priorUserTexts])
    ) {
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
      const cacheKey = Call1Cache.buildKey({
        userId,
        domain: dto.domain,
        languageCode: selectedCode,
        queryText: dto.query,
        contextHashMaterial: createHash('sha256')
          .update(contextMaterial)
          .digest('hex'),
      });
      // Answer language follows query script when it clearly differs from languageCode
      // (e.g. Amharic Geʽez typed while the UI language is English).
      const answerLangCode = resolveAnswerLanguageCode({
        query: dto.query,
        selectedCode,
      });
      let answerLangName = dto.languageName?.trim() || languageDisplayName(selectedCode);
      if (answerLangCode !== selectedCode) {
        answerLangName = languageDisplayName(answerLangCode);
        this.logger.debug(
          `Answer language override selected=${selectedCode || '∅'} → ${answerLangCode}`,
        );
      }

      let call1 = this.call1Cache.get(cacheKey);
      if (!call1) {
        if (
          shouldSkipCall1Llm({
            languageCode: answerLangCode,
            priorUserTurnCount: priorUserTexts.length,
            call1LlmEnabled: this.isCall1LlmEnabled(),
          })
        ) {
          call1 = localCall1(dto.query);
          this.logger.debug(
            `Call1 local ${Call1Cache.redactedKeyPreview(cacheKey)}`,
          );
        } else {
          call1 = await this.gemini.call1Flash({
            query: dto.query,
            languageCode: answerLangCode,
            priorUserTurns: priorUserTexts,
          });
          this.logger.debug(
            `Call1 miss ${Call1Cache.redactedKeyPreview(cacheKey)}`,
          );
        }
        this.call1Cache.set(cacheKey, call1);
      } else {
        this.logger.debug(
          `Call1 hit ${Call1Cache.redactedKeyPreview(cacheKey)}`,
        );
      }

      if (anyEmergencyHit([call1.faithfulTranslation], 'user')) {
        return this.emergency(userId, true);
      }

      if (dto.domain === 'auto') {
        domain = resolveAutoDomain(call1.faithfulTranslation);
        this.logger.debug(`Auto domain selected: ${domain}`);
      }

      const tradition =
        dto.tradition ?? mapUserReligionToTradition(dto.religionType);
      if (domain === 'religion' && !tradition) {
        return this.refuse('out_of_scope');
      }

      if (stickyDosage) {
        return this.refuse('dosage_intent', userId, false);
      }

      if (
        anyDosageIntent([
          call1.faithfulTranslation,
          dto.query,
          ...priorUserTexts,
        ])
      ) {
        return this.refuse('dosage_intent', userId, historyOmitted);
      }

      const { retrievalQuery } = await this.glossary.buildRetrievalQuery(
        domain,
        call1.faithfulTranslation,
        call1.expansionTerms,
      );

      const followUpRewrite = priorUserTexts.length > 0;
      // Non-EN first ask: Leg C on raw script vs EN corpus is a weak signal
      // Normalize eng→en via isEnglishLanguageCode so Leg C is not skipped for "eng".
      const skipOriginalLeg =
        followUpRewrite ||
        (answerLangCode.length > 0 &&
          !isEnglishLanguageCode(answerLangCode));

      const rerankOn = this.isRerankEnabled();
      const retrieved = await this.retrieval.hybridRetrieve({
        domain,
        tradition: domain === 'religion' ? tradition : null,
        faithfulTranslation: call1.faithfulTranslation,
        retrievalQuery,
        originalQuery: dto.query,
        includeOriginalLeg: !skipOriginalLeg,
        fusedTop: rerankOn ? FUSED_TOP_RERANK : undefined,
      });

      // Intentional Leg C skip (follow-up / non-EN): gate on faithful + RRF only.
      // Identical EN query: Leg C mirrored from A — full gate with A∩C still applies.
      if (
        !passesPreLlmGate({
          faithfulBestDistance: retrieved.faithfulBestDistance,
          originalBestDistance: retrieved.originalBestDistance,
          topRrfScore: retrieved.topRrfScore,
          aIntersectCCount: retrieved.aIntersectCCount,
          followUpRewrite: skipOriginalLeg,
        }) ||
        retrieved.chunks.length === 0
      ) {
        return this.refuse('weak_retrieval');
      }

      // Phase 2: optional Gemini re-rank (soft fallback to RRF order).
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
            .filter((c): c is (typeof answerChunks)[number] => !!c)
            .slice(0, 5);
          if (reranked.length > 0) {
            answerChunks = reranked;
            this.logger.debug(
              `Re-rank applied (${orderedIds.length} ids → ${answerChunks.length} chunks)`,
            );
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          this.logger.warn(
            `Re-rank failed — keeping RRF order (${msg.slice(0, 120)})`,
          );
          answerChunks = retrieved.chunks.slice(0, 5);
        }
      }

      // Non-EN (selected or detected from query script) always Call2.
      const useExtractive = shouldUseExtractiveAnswer({
        generativeEnabled: this.isGenerativeAnswerEnabled(),
        languageCode: answerLangCode,
      });
      const call2Chunks = answerChunks.map((c) => ({
        id: c.id,
        textEn: c.textEn,
      }));
      let call2 = useExtractive
        ? buildExtractiveAnswer(answerChunks)
        : await this.gemini.call2Generate({
            questionEn: call1.faithfulTranslation,
            chunks: call2Chunks,
            responseLanguageCode: answerLangCode || 'en',
            responseLanguageName: answerLangName,
          });

      if (!answerUsesAllowedScript(call2.answer, answerLangCode || 'en')) {
        this.logger.warn(
          `Call2 returned mixed/invalid script for ${answerLangCode || 'en'} — retrying with strict script rules`,
        );
        call2 = await this.gemini.call2Generate({
          questionEn: call1.faithfulTranslation,
          chunks: call2Chunks,
          responseLanguageCode: answerLangCode || 'en',
          responseLanguageName: answerLangName,
          strictScript: true,
        });
      }

      if (!answerUsesAllowedScript(call2.answer, answerLangCode || 'en')) {
        this.logger.warn(
          `Call2 still returned invalid script for ${answerLangCode || 'en'} — refusing answer`,
        );
        return this.scriptValidationRefusal(answerLangCode || 'en');
      }

      const allowed = new Set(answerChunks.map((c) => c.id));
      let used = [
        ...new Set(
          (call2.used_chunk_ids ?? []).filter((id) => allowed.has(id)),
        ),
      ];
      // Call2b cite-only when the model answered but omitted citations (fail-closed).
      if (
        !useExtractive &&
        used.length === 0 &&
        call2.answer?.trim() &&
        call2Chunks.length > 0
      ) {
        this.logger.debug('Call2 omitted used_chunk_ids — Call2b cite-only');
        try {
          used = await this.gemini.call2CiteOnly({
            answer: call2.answer,
            chunks: call2Chunks,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          this.logger.warn(
            `Call2b cite-only failed (${msg.slice(0, 120)})`,
          );
        }
      }
      // Opt-in only (RAG_CITATION_AUTOFILL): lite models sometimes omit citation ids.
      // Prod default is fail-closed → validation refuse.
      if (
        used.length === 0 &&
        call2.answer?.trim() &&
        answerChunks.length > 0 &&
        this.isCitationAutofillEnabled()
      ) {
        used = answerChunks.slice(0, 2).map((c) => c.id);
        this.logger.debug(
          'Call2 omitted used_chunk_ids — RAG_CITATION_AUTOFILL attached top retrieved chunks',
        );
      }
      if (used.length === 0 || !call2.answer?.trim()) {
        return this.refuse('validation');
      }

      // Answer mode: hard crisis only (not educational warning-sign copy)
      if (anyEmergencyHit([call2.answer], 'answer')) {
        return this.emergency(userId, true);
      }

      let answer = call2.answer.trim();
      if (useExtractive) {
        // Extractive pastes corpus text — strip dose quantities even when "grounded"
        answer = redactIncidentalQuantities(answer);
      } else {
        const chunkBlob = answerChunks
          .filter((c) => used.includes(c.id))
          .map((c) => c.textEn)
          .join('\n');
        answer = redactUngroundedQuantities(answer, chunkBlob);
      }

      // Phase 2 NLI: skip extractive (verbatim) and non-EN Call2 (EN chunks vs
      // translated answers → high FP; citations + quantity redact remain).
      // Hard-refuse when Flash returns grounded=false on generative EN.
      // Infra/quota soft-pass (same availability posture as re-rank → RRF).
      if (
        this.isNliEnabled() &&
        answer &&
        !useExtractive &&
        isEnglishLanguageCode(answerLangCode)
      ) {
        try {
          const nliChunks = answerChunks
            .filter((c) => used.includes(c.id))
            .map((c) => ({ id: c.id, textEn: c.textEn }));
          const nli = await this.gemini.verifyGroundedness({
            answer,
            chunks: nliChunks.length > 0 ? nliChunks : call2Chunks,
          });
          if (!nli.grounded) {
            this.logger.debug(
              `NLI ungrounded spans=${(nli.unsupportedSpans ?? []).slice(0, 3).join('|')}`,
            );
            return this.refuse('validation');
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          this.logger.warn(
            `NLI infra soft-pass — keeping answer (${msg.slice(0, 120)})`,
          );
        }
      }

      const byId = new Map(answerChunks.map((c) => [c.id, c]));
      const citations: RagCitationDto[] = used.map((id) => {
        const c = byId.get(id)!;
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
    } catch (err) {
      this.logger.warn(
        `RAG ask failed closed: ${(err as Error).message?.slice(0, 120)}`,
      );
      return this.refuse(stickyDosage ? 'dosage_intent' : 'infra');
    }
  }

  private refuse(
    refuseKind: string,
    userId?: string,
    markSticky?: boolean,
  ): RagAskResponseDto {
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

  /** Crisis reply must not depend on DB sticky write succeeding. */
  private emergency(
    userId?: string,
    markSticky?: boolean,
  ): RagAskResponseDto {
    if (userId && markSticky) {
      this.stickySafety.markBackground(userId, 'emergency');
    }
    return {
      status: 'emergency',
      escalate: true,
      refuseKind: 'emergency',
      answer: EMERGENCY_USER_COPY,
    };
  }

  private refuseCopy(kind: string): string {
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

  private scriptValidationRefusal(languageCode: string): RagAskResponseDto {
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
}
