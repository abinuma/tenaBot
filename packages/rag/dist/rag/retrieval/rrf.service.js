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
var RrfRetrievalService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.RrfRetrievalService = exports.FUSED_TOP_RERANK = void 0;
exports.buildOrTsQuery = buildOrTsQuery;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const gemini_client_1 = require("../gemini/gemini.client");
const RRF_K = 60;
const LEG_TOP = 20;
const FUSED_TOP_DEFAULT = 5;
exports.FUSED_TOP_RERANK = 8;
let RrfRetrievalService = RrfRetrievalService_1 = class RrfRetrievalService {
    constructor(prisma, gemini) {
        this.prisma = prisma;
        this.gemini = gemini;
        this.logger = new common_1.Logger(RrfRetrievalService_1.name);
    }
    async hybridRetrieve(params) {
        const fusedTop = Number.isFinite(params.fusedTop) && params.fusedTop > 0
            ? Math.min(20, Math.floor(params.fusedTop))
            : FUSED_TOP_DEFAULT;
        const filterTradition = params.domain === 'religion' ? params.tradition : null;
        const sameQuery = params.faithfulTranslation.trim().toLowerCase() ===
            params.originalQuery.trim().toLowerCase();
        const includeOriginalLeg = params.includeOriginalLeg !== false && !sameQuery;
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
                : Promise.resolve([]),
        ]);
        const scores = new Map();
        const addLeg = (ids) => {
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
        const metaById = new Map();
        for (const row of [...legA, ...legB, ...legC]) {
            if (!metaById.has(row.id))
                metaById.set(row.id, row);
        }
        const chunks = [];
        for (const id of sortedIds) {
            const row = metaById.get(id);
            if (!row)
                continue;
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
        let originalBestDistance = null;
        let legCIds = [];
        if (includeOriginalLeg) {
            const cIds = new Set(legC.map((r) => r.id));
            for (const id of aIds) {
                if (cIds.has(id))
                    aIntersectCCount += 1;
            }
            originalBestDistance = legC[0]?.distance ?? null;
            legCIds = legC.map((r) => r.id);
        }
        else if (originalLegMirrored) {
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
    async vectorLeg(embedding, domain, tradition) {
        const vec = `[${embedding.join(',')}]`;
        const traditionSql = tradition != null ? `AND c."tradition" = $3` : '';
        const params = tradition != null
            ? [vec, domain, tradition, LEG_TOP]
            : [vec, domain, LEG_TOP];
        const limitParam = tradition != null ? '$4' : '$3';
        const rows = await this.prisma.$queryRawUnsafe(`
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
      `, ...params);
        return rows.map((r) => ({
            ...r,
            distance: Number(r.distance),
        }));
    }
    async ftsLeg(retrievalQuery, domain, tradition) {
        const orQuery = buildOrTsQuery(retrievalQuery);
        if (!orQuery)
            return [];
        try {
            const traditionSql = tradition != null ? `AND c."tradition" = $3` : '';
            const params = tradition != null
                ? [orQuery, domain, tradition, LEG_TOP]
                : [orQuery, domain, LEG_TOP];
            const limitParam = tradition != null ? '$4' : '$3';
            const rows = await this.prisma.$queryRawUnsafe(`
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
        `, ...params);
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
        }
        catch (err) {
            this.logger.warn(`FTS leg failed: ${err.message}`);
            return [];
        }
    }
};
exports.RrfRetrievalService = RrfRetrievalService;
exports.RrfRetrievalService = RrfRetrievalService = RrfRetrievalService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        gemini_client_1.GeminiClient])
], RrfRetrievalService);
function buildOrTsQuery(text) {
    const words = text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
    const uniq = [...new Set(words)].slice(0, 24);
    if (!uniq.length)
        return null;
    return uniq.map((w) => `${w}:*`).join(' | ');
}
//# sourceMappingURL=rrf.service.js.map