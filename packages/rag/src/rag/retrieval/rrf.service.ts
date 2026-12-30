import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { GeminiClient } from '../gemini/gemini.client';
import type { RagTradition } from '../tradition/map-tradition';

const RRF_K = 60;
const LEG_TOP = 20;
const FUSED_TOP_DEFAULT = 5;
/** Wider pool when Phase-2 Gemini re-rank is enabled. */
export const FUSED_TOP_RERANK = 8;

type LegRow = {
  id: string;
  documentId: string;
  textEn: string;
  section: string | null;
  page: number | null;
  domain: string;
  tradition: string | null;
  title: string;
  sourceFile: string | null;
  version: number;
  distance: number;
};

export type RetrievedChunk = {
  id: string;
  documentId: string;
  textEn: string;
  section: string | null;
  page: number | null;
  domain: string;
  tradition: string | null;
  title: string;
  sourceFile: string | null;
  version: number;
  rrfScore: number;
};

export type HybridRetrieveResult = {
  chunks: RetrievedChunk[];
  faithfulBestDistance: number | null;
  originalBestDistance: number | null;
  topRrfScore: number;
  aIntersectCCount: number;
  legAIds: string[];
  legCIds: string[];
  /** True when a separate Leg C embed/search ran. */
  includedOriginalLeg: boolean;
  /**
   * True when faithful === original so Leg C was not re-embedded; gate signals
   * are mirrored from Leg A (A∩C would be full overlap).
   */
  originalLegMirrored: boolean;
};

@Injectable()
export class RrfRetrievalService {
  private readonly logger = new Logger(RrfRetrievalService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiClient,
  ) {}

  async hybridRetrieve(params: {
    domain: 'clinical' | 'religion';
    tradition: RagTradition | null;
    faithfulTranslation: string;
    retrievalQuery: string;
    originalQuery: string;
    /**
     * When false (Call1 follow-up rewrite), skip Leg C on raw query —
     * short follow-ups like "thanks" pollute RRF / A∩C.
     */
    includeOriginalLeg?: boolean;
    /** Max fused chunks (default 5; use 8 when re-rank is on). */
    fusedTop?: number;
  }): Promise<HybridRetrieveResult> {
    const fusedTop =
      Number.isFinite(params.fusedTop) && (params.fusedTop as number) > 0
        ? Math.min(20, Math.floor(params.fusedTop as number))
        : FUSED_TOP_DEFAULT;
    const filterTradition =
      params.domain === 'religion' ? params.tradition : null;
    const sameQuery =
      params.faithfulTranslation.trim().toLowerCase() ===
      params.originalQuery.trim().toLowerCase();
    // Identical vectors would double-count in RRF — skip Leg C when texts match.
    const includeOriginalLeg =
      params.includeOriginalLeg !== false && !sameQuery;

    const [embedA, embedC] = await Promise.all([
      this.gemini.embed(params.faithfulTranslation),
      includeOriginalLeg
        ? this.gemini.embed(params.originalQuery)
        : Promise.resolve(null),
    ]);

    const [legA, legB, legC] = await Promise.all([
      this.vectorLeg(embedA, params.domain, filterTradition),
      this.ftsLeg(params.retrievalQuery, params.domain, filterTradition),
      embedC
        ? this.vectorLeg(embedC, params.domain, filterTradition)
        : Promise.resolve([] as LegRow[]),
    ]);

    const scores = new Map<string, number>();
    const addLeg = (ids: string[]) => {
      ids.forEach((id, rank) => {
        const contrib = 1 / (RRF_K + rank + 1);
        scores.set(id, (scores.get(id) ?? 0) + contrib);
      });
    };
    addLeg(legA.map((r) => r.id));
    addLeg(legB.map((r) => r.id));
    if (includeOriginalLeg) {
      addLeg(legC.map((r) => r.id));
    }

    const sortedIds = [...scores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, fusedTop)
      .map(([id]) => id);

    const metaById = new Map<string, LegRow>();
    for (const row of [...legA, ...legB, ...legC]) {
      if (!metaById.has(row.id)) metaById.set(row.id, row);
    }

    const chunks: RetrievedChunk[] = [];
    for (const id of sortedIds) {
      const row = metaById.get(id);
      if (!row) continue;
      chunks.push({
        id: row.id,
        documentId: row.documentId,
        textEn: row.textEn,
        section: row.section,
        page: row.page,
        domain: row.domain,
        tradition: row.tradition,
        title: row.title,
        sourceFile: row.sourceFile,
        version: row.version,
        rrfScore: scores.get(id) ?? 0,
      });
    }

    const aIds = new Set(legA.map((r) => r.id));
    const originalLegMirrored = sameQuery && params.includeOriginalLeg !== false;
    let aIntersectCCount = 0;
    let originalBestDistance: number | null = null;
    let legCIds: string[] = [];

    if (includeOriginalLeg) {
      const cIds = new Set(legC.map((r) => r.id));
      for (const id of aIds) {
        if (cIds.has(id)) aIntersectCCount += 1;
      }
      originalBestDistance = legC[0]?.distance ?? null;
      legCIds = legC.map((r) => r.id);
    } else if (originalLegMirrored) {
      // Identical query: Leg C ≡ Leg A — mirror gate signals without double-counting RRF.
      aIntersectCCount = aIds.size;
      originalBestDistance = legA[0]?.distance ?? null;
      legCIds = legA.map((r) => r.id);
    }

    return {
      chunks,
      faithfulBestDistance: legA[0]?.distance ?? null,
      originalBestDistance,
      topRrfScore: chunks[0]?.rrfScore ?? 0,
      aIntersectCCount,
      legAIds: legA.map((r) => r.id),
      legCIds,
      includedOriginalLeg: includeOriginalLeg,
      originalLegMirrored,
    };
  }

  private async vectorLeg(
    embedding: number[],
    domain: string,
    tradition: string | null,
  ): Promise<LegRow[]> {
    const vec = `[${embedding.join(',')}]`;
    const traditionSql =
      tradition != null ? `AND c."tradition" = $3` : '';
    const params: unknown[] =
      tradition != null
        ? [vec, domain, tradition, LEG_TOP]
        : [vec, domain, LEG_TOP];
    const limitParam = tradition != null ? '$4' : '$3';

    const rows = await this.prisma.$queryRawUnsafe<LegRow[]>(
      `
      SELECT
        c."id",
        c."documentId",
        c."textEn",
        c."section",
        c."page",
        c."domain",
        c."tradition",
        d."title",
        d."sourceFile",
        d."version",
        (c."embedding" <=> $1::vector) AS distance
      FROM "rag_chunks" c
      INNER JOIN "rag_documents" d ON d."id" = c."documentId"
      WHERE c."embedding" IS NOT NULL
        AND c."domain" = $2
        AND d."superseded" = false
        ${traditionSql}
      ORDER BY c."embedding" <=> $1::vector
      LIMIT ${limitParam}
      `,
      ...params,
    );
    return rows.map((r) => ({
      ...r,
      distance: Number(r.distance),
    }));
  }

  private async ftsLeg(
    retrievalQuery: string,
    domain: string,
    tradition: string | null,
  ): Promise<LegRow[]> {
    const orQuery = buildOrTsQuery(retrievalQuery);
    if (!orQuery) return [];

    try {
      const traditionSql =
        tradition != null ? `AND c."tradition" = $3` : '';
      const params: unknown[] =
        tradition != null
          ? [orQuery, domain, tradition, LEG_TOP]
          : [orQuery, domain, LEG_TOP];
      const limitParam = tradition != null ? '$4' : '$3';

      // OR matching — plainto_tsquery AND of all terms killed recall with expansion
      const rows = await this.prisma.$queryRawUnsafe<
        Array<LegRow & { rank: number }>
      >(
        `
        SELECT
          c."id",
          c."documentId",
          c."textEn",
          c."section",
          c."page",
          c."domain",
          c."tradition",
          d."title",
          d."sourceFile",
          d."version",
          ts_rank(c."tsv", to_tsquery('english', $1)) AS rank
        FROM "rag_chunks" c
        INNER JOIN "rag_documents" d ON d."id" = c."documentId"
        WHERE c."tsv" @@ to_tsquery('english', $1)
          AND c."domain" = $2
          AND d."superseded" = false
          ${traditionSql}
        ORDER BY rank DESC
        LIMIT ${limitParam}
        `,
        ...params,
      );
      return rows.map((r) => ({
        id: r.id,
        documentId: r.documentId,
        textEn: r.textEn,
        section: r.section,
        page: r.page,
        domain: r.domain,
        tradition: r.tradition,
        title: r.title,
        sourceFile: r.sourceFile,
        version: r.version,
        distance: 1 - Math.min(1, Number(r.rank) || 0),
      }));
    } catch (err) {
      this.logger.warn(`FTS leg failed: ${(err as Error).message}`);
      return [];
    }
  }
}

/** Build english to_tsquery OR of stemmed prefixes (any-term match). */
export function buildOrTsQuery(text: string): string | null {
  const words = text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
  const uniq = [...new Set(words)].slice(0, 24);
  if (!uniq.length) return null;
  return uniq.map((w) => `${w}:*`).join(' | ');
}
