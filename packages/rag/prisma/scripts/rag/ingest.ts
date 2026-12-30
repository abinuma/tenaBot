/**
 * RAG Phase 1 ingest — reads ONLY backend/rag/ingest-ready/{clinical,religion}/*.md
 * + manifest.json. Never reads my_docs translated/en/.
 *
 * Usage (from backend/): npm run rag:ingest
 * Requires: DATABASE_URL, GEMINI_API_KEY
 */
import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';

const EMBED_MODEL =
  process.env.GEMINI_EMBED_MODEL?.trim() || 'gemini-embedding-2';
const EMBED_DIM = 768;
const EMBED_TIMEOUT_MS = 60_000;

type FrontMatter = {
  id: string;
  title: string;
  domain: string;
  tradition?: string | null;
  language?: string;
  source_file?: string;
  source_language?: string;
  translation_method?: string;
  scripture_version?: string | null;
  review_status?: string;
  version?: number;
  prepared?: string;
  source_pages?: number;
};

type ChunkDraft = {
  orderIndex: number;
  textEn: string;
  section: string | null;
  page: number | null;
};

function ingestReadyRoot(): string {
  const fromEnv = process.env.RAG_INGEST_READY_ROOT?.trim();
  if (fromEnv) return path.resolve(fromEnv);

  const cwd = process.cwd();
  // Prefer corpus shipped inside backend/ (works in Docker where cwd is /app)
  const candidates = [
    path.resolve(cwd, 'rag', 'ingest-ready'),
    path.resolve(__dirname, '../../../rag/ingest-ready'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'manifest.json'))) return dir;
  }
  return candidates[0]!;
}

function parseFrontMatter(raw: string): { meta: FrontMatter; body: string } {
  if (!raw.startsWith('---')) {
    throw new Error('Missing YAML front matter');
  }
  const end = raw.indexOf('\n---', 3);
  if (end < 0) throw new Error('Unclosed YAML front matter');
  const yamlBlock = raw.slice(3, end).trim();
  const body = raw.slice(end + 4).replace(/^\r?\n/, '');
  const meta: Record<string, unknown> = {};
  for (const line of yamlBlock.split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!m) continue;
    const key = m[1]!;
    let val = m[2]!.trim();
    if (val === 'null') {
      meta[key] = null;
      continue;
    }
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (/^\d+$/.test(val)) {
      meta[key] = Number(val);
      continue;
    }
    meta[key] = val;
  }
  if (!meta.id || !meta.title || !meta.domain) {
    throw new Error('Front matter requires id, title, domain');
  }
  return { meta: meta as FrontMatter, body };
}

function stripPageMarkers(text: string): {
  cleaned: string;
  page: number | null;
} {
  let page: number | null = null;
  const pageRe = /<!--\s*source\s+p\.(\d+)\s*-->/gi;
  let m: RegExpExecArray | null;
  while ((m = pageRe.exec(text)) !== null) {
    page = Number(m[1]);
  }
  // New regex instance — do not reuse pageRe after exec() (lastIndex).
  const cleaned = text
    .replace(/<!--\s*source\s+p\.\d+\s*-->/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\bTranslator note[:\s][^\n]*/gi, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { cleaned, page };
}

function chunkByHeadings(body: string): ChunkDraft[] {
  const lines = body.split(/\r?\n/);
  const chunks: ChunkDraft[] = [];
  let section: string | null = null;
  let buf: string[] = [];
  let page: number | null = null;
  let orderIndex = 0;

  const flush = () => {
    const raw = buf.join('\n');
    const { cleaned, page: p } = stripPageMarkers(raw);
    if (p != null) page = p;
    if (!cleaned || cleaned.length < 20) {
      buf = [];
      return;
    }
    if (cleaned.includes('<!--')) {
      throw new Error(`Chunk still contains HTML comment after strip (section=${section})`);
    }
    if (/translator note/i.test(cleaned)) {
      throw new Error(`Chunk still contains translator note (section=${section})`);
    }
    chunks.push({
      orderIndex: orderIndex++,
      textEn: cleaned,
      section,
      page,
    });
    buf = [];
  };

  for (const line of lines) {
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      flush();
      section = heading[2]!.trim();
      buf.push(line);
      continue;
    }
    const pageOnly = line.match(/<!--\s*source\s+p\.(\d+)\s*-->/i);
    if (pageOnly) {
      page = Number(pageOnly[1]);
    }
    buf.push(line);
  }
  flush();
  return chunks;
}

function l2Normalize(values: number[]): number[] {
  let sum = 0;
  for (const v of values) sum += v * v;
  const n = Math.sqrt(sum);
  if (!n || !Number.isFinite(n)) return values;
  return values.map((v) => v / n);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function errText(err: unknown): string {
  const e = err as { message?: string; cause?: { message?: string; code?: string } };
  return `${e?.message ?? err} ${e?.cause?.message ?? ''} ${e?.cause?.code ?? ''}`;
}

function isRateLimited(err: unknown): boolean {
  const e = err as { status?: number };
  return e?.status === 429 || /RESOURCE_EXHAUSTED|rate.?limit|quota/i.test(errText(err));
}

/** Daily free-tier caps can't be waited out in-process (retry says hours). */
function isDailyQuota(err: unknown): boolean {
  return /per day|RequestsPerDay|tokens per day/i.test(errText(err));
}

function isTransientNetwork(err: unknown): boolean {
  return /ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|fetch failed|socket|network/i.test(
    errText(err),
  );
}

function embedCacheDir(): string {
  return path.resolve(__dirname, '../../../rag/.embed-cache');
}

function embedCachePath(docId: string, contentHash: string): string {
  return path.join(embedCacheDir(), `${docId}-${contentHash}.json`);
}

function loadEmbedCache(
  docId: string,
  contentHash: string,
  expected: number,
): number[][] {
  const file = embedCachePath(docId, contentHash);
  if (!fs.existsSync(file)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as {
      model?: string;
      dim?: number;
      vectors?: number[][];
    };
    if (
      parsed.model !== EMBED_MODEL ||
      parsed.dim !== EMBED_DIM ||
      !Array.isArray(parsed.vectors)
    ) {
      return [];
    }
    return parsed.vectors.filter(
      (v) => Array.isArray(v) && v.length === EMBED_DIM,
    );
  } catch {
    return [];
  }
}

function saveEmbedCache(
  docId: string,
  contentHash: string,
  vectors: number[][],
): void {
  const dir = embedCacheDir();
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    embedCachePath(docId, contentHash),
    JSON.stringify({ model: EMBED_MODEL, dim: EMBED_DIM, vectors }),
  );
}

function clearEmbedCache(docId: string, contentHash: string): void {
  const file = embedCachePath(docId, contentHash);
  if (fs.existsSync(file)) fs.unlinkSync(file);
}

async function embedOne(
  ai: GoogleGenAI,
  text: string,
  attempt = 1,
): Promise<number[]> {
  const truncated = text.slice(0, 8000);
  try {
    const res = await ai.models.embedContent({
      model: EMBED_MODEL,
      contents: truncated,
      config: {
        outputDimensionality: EMBED_DIM,
        abortSignal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
      },
    });
    const values = res.embeddings?.[0]?.values;
    if (!values || values.length !== EMBED_DIM) {
      throw new Error(`Bad embedding dim ${values?.length}`);
    }
    return l2Normalize(values);
  } catch (err) {
    if (isDailyQuota(err)) {
      throw new Error(
        `Gemini free-tier daily embed quota exhausted. Wait for reset or enable billing, then re-run (completed docs are skipped unless RAG_INGEST_FORCE=1).`,
      );
    }
    const retryable = isRateLimited(err) || isTransientNetwork(err);
    if (!retryable || attempt >= 8) throw err;
    const waitMs = Math.min(60_000, 2_000 * 2 ** (attempt - 1));
    console.warn(
      `Embed retry ${attempt}/8 (${isRateLimited(err) ? 'rate-limit' : 'network'}) — waiting ${Math.round(waitMs / 1000)}s`,
    );
    await sleep(waitMs);
    return embedOne(ai, text, attempt + 1);
  }
}

async function embedBatch(
  ai: GoogleGenAI,
  texts: string[],
  cache?: { docId: string; contentHash: string },
): Promise<number[][]> {
  const out: number[][] = cache
    ? loadEmbedCache(cache.docId, cache.contentHash, texts.length)
    : [];
  if (out.length > 0) {
    console.log(`  resumed embed cache at ${out.length}/${texts.length}`);
  }
  // Free-tier embed TPM is tight; pace requests and retry on 429/network.
  const paceMs = Number(process.env.RAG_EMBED_PACE_MS ?? 1200);
  for (let i = out.length; i < texts.length; i++) {
    out.push(await embedOne(ai, texts[i]!));
    if (cache && ((i + 1) % 10 === 0 || i + 1 === texts.length)) {
      saveEmbedCache(cache.docId, cache.contentHash, out);
    }
    if ((i + 1) % 10 === 0) {
      console.log(`  embedded ${i + 1}/${texts.length}`);
    }
    if (i + 1 < texts.length && paceMs > 0) await sleep(paceMs);
  }
  return out;
}

type PlannedDoc = { id: string; filePath: string; raw: string };

function validateManifest(
  root: string,
  entries: Array<{ id: string; path: string; domain: string }>,
): PlannedDoc[] {
  if (entries.length === 0) {
    throw new Error('manifest.json lists no documents — refusing to supersede everything');
  }
  const errors: string[] = [];
  const planned: PlannedDoc[] = [];
  const seen = new Set<string>();
  const domainRoots = ['clinical', 'religion'].map((d) => path.resolve(root, d));

  for (const entry of entries) {
    const filePath = path.resolve(root, entry.path);
    const inDomain = domainRoots.some(
      (dr) => filePath.startsWith(dr + path.sep),
    );
    if (!inDomain) {
      errors.push(`${entry.id}: path escapes ingest-ready/{clinical,religion}: ${entry.path}`);
      continue;
    }
    if (!filePath.endsWith('.md') || path.basename(filePath) === 'README.md') {
      errors.push(`${entry.id}: not an ingestable .md file: ${entry.path}`);
      continue;
    }
    if (!fs.existsSync(filePath)) {
      errors.push(`${entry.id}: listed file is missing: ${entry.path}`);
      continue;
    }
    if (seen.has(entry.id)) {
      errors.push(`${entry.id}: duplicate manifest id`);
      continue;
    }
    seen.add(entry.id);
    const raw = fs.readFileSync(filePath, 'utf8');
    const { meta } = parseFrontMatter(raw);
    if (meta.id !== entry.id) {
      errors.push(`${entry.id}: front matter id is ${meta.id}`);
      continue;
    }
    planned.push({ id: entry.id, filePath, raw });
  }

  if (errors.length > 0) {
    throw new Error(`Manifest validation failed:\n  ${errors.join('\n  ')}`);
  }
  return planned;
}

function vectorLiteral(values: number[]): string {
  return `[${values.join(',')}]`;
}

async function main() {
  const root = ingestReadyRoot();
  const manifestPath = path.join(root, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    console.error(`Manifest missing: ${manifestPath}`);
    process.exit(1);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    documents: Array<{ id: string; path: string; domain: string }>;
  };

  // Validate the whole manifest before any write: a listed-but-missing file must fail
  // the run, never get skipped and then superseded.
  const planned = validateManifest(root, manifest.documents ?? []);
  console.log(`Manifest OK: ${planned.length} documents`);

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error('GEMINI_API_KEY is required');
    process.exit(1);
  }

  const prisma = new PrismaClient();
  const ai = new GoogleGenAI({ apiKey });
  console.log(`Using embed model ${EMBED_MODEL} dim=${EMBED_DIM}`);

  let docCount = 0;
  let chunkCount = 0;

  try {
    for (const { filePath, raw } of planned) {
      const { meta, body } = parseFrontMatter(raw);

      const domain = meta.domain;
      const tradition =
        domain === 'religion'
          ? meta.tradition?.toString() ?? null
          : meta.tradition
            ? String(meta.tradition)
            : null;

      if (domain === 'religion' && !tradition) {
        throw new Error(`Religion doc ${meta.id} missing tradition`);
      }

      const drafts = chunkByHeadings(body);

      // Resume-friendly: skip docs already fully ingested (set RAG_INGEST_FORCE=1 to redo)
      if (process.env.RAG_INGEST_FORCE?.trim() !== '1') {
        const existing = await prisma.ragChunk.count({
          where: { documentId: meta.id },
        });
        if (existing === drafts.length && existing > 0) {
          console.log(
            `Skip ${meta.id}: already has ${existing} chunks (RAG_INGEST_FORCE=1 to redo)`,
          );
          chunkCount += existing;
          docCount += 1;
          continue;
        }
      }

      console.log(`Doc ${meta.id}: ${drafts.length} chunks — embedding…`);

      const contentHash = createHash('sha256')
        .update(drafts.map((d) => d.textEn).join('\0'))
        .digest('hex')
        .slice(0, 16);

      // Embed first — failure leaves prior document+chunks unchanged;
      // mid-doc progress is cached under rag/.embed-cache/
      const embeddings = await embedBatch(
        ai,
        drafts.map((d) => d.textEn),
        { docId: meta.id, contentHash },
      );

      // Document upsert + chunk replace in one transaction (large docs need a long timeout)
      await prisma.$transaction(
        async (tx) => {
          await tx.ragDocument.upsert({
            where: { id: meta.id },
            create: {
              id: meta.id,
              title: meta.title,
              domain,
              tradition,
              version: meta.version ?? 1,
              sourceFile: meta.source_file ?? null,
              sourceLanguage: meta.source_language ?? null,
              translationMethod: meta.translation_method ?? null,
              scriptureVersion: meta.scripture_version
                ? String(meta.scripture_version)
                : null,
              reviewStatus: meta.review_status ?? null,
              language: meta.language ?? 'en',
              sourcePages: meta.source_pages ?? null,
              prepared: meta.prepared ?? null,
              superseded: false,
            },
            update: {
              title: meta.title,
              domain,
              tradition,
              version: meta.version ?? 1,
              sourceFile: meta.source_file ?? null,
              sourceLanguage: meta.source_language ?? null,
              translationMethod: meta.translation_method ?? null,
              scriptureVersion: meta.scripture_version
                ? String(meta.scripture_version)
                : null,
              reviewStatus: meta.review_status ?? null,
              language: meta.language ?? 'en',
              sourcePages: meta.source_pages ?? null,
              prepared: meta.prepared ?? null,
              superseded: false,
            },
          });

          await tx.ragChunk.deleteMany({ where: { documentId: meta.id } });

          // Multi-row inserts — 383 single round-trips blew the default 5s txn window
          const BATCH = 40;
          for (let start = 0; start < drafts.length; start += BATCH) {
            const slice = drafts.slice(start, start + BATCH);
            const valuesSql: string[] = [];
            const params: unknown[] = [];
            let p = 1;
            for (let j = 0; j < slice.length; j++) {
              const d = slice[j]!;
              const emb = embeddings[start + j]!;
              const id = createHash('sha256')
                .update(`${meta.id}:${d.orderIndex}`)
                .digest('hex')
                .slice(0, 32);
              valuesSql.push(
                `($${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++}::vector,NOW(),NOW())`,
              );
              params.push(
                id,
                meta.id,
                d.orderIndex,
                d.textEn,
                d.section,
                d.page,
                domain,
                tradition,
                vectorLiteral(emb),
              );
            }
            await tx.$executeRawUnsafe(
              `INSERT INTO "rag_chunks"
                ("id","documentId","orderIndex","textEn","section","page","domain","tradition","embedding","createdAt","updatedAt")
               VALUES ${valuesSql.join(',')}`,
              ...params,
            );
          }
        },
        { timeout: 300_000, maxWait: 30_000 },
      );

      clearEmbedCache(meta.id, contentHash);
      chunkCount += drafts.length;
      docCount += 1;
      console.log(`Upserted ${meta.id} (${drafts.length} chunks) from ${path.relative(root, filePath)}`);
    }

    // Retracted / removed from manifest → stop serving. Only reached when every
    // manifest entry ingested (any failure above throws first).
    const manifestIds = planned.map((p) => p.id);
    const superseded = await prisma.ragDocument.updateMany({
      where: { id: { notIn: manifestIds }, superseded: false },
      data: { superseded: true },
    });
    if (superseded.count > 0) {
      console.log(`Marked superseded (not in manifest): ${superseded.count}`);
    }

    const docs = await prisma.ragDocument.count({
      where: { superseded: false },
    });
    const badChunks = await prisma.$queryRawUnsafe<Array<{ c: bigint }>>(
      `SELECT COUNT(*)::bigint AS c FROM "rag_chunks"
       WHERE "embedding" IS NULL
          OR "domain" IS NULL
          OR ("domain" = 'religion' AND ("tradition" IS NULL OR "tradition" = ''))
          OR "textEn" LIKE '%<!--%'
          OR "textEn" ILIKE '%translator note%'`,
    );
    const bad = Number(badChunks[0]?.c ?? 0);
    console.log(
      `\nAcceptance: activeDocs=${docs} chunks=${chunkCount} badChunks=${bad}`,
    );
    if (docs < 7) {
      console.error('FAIL: expected at least 7 active documents');
      process.exit(1);
    }
    if (bad > 0) {
      console.error('FAIL: bad chunks present');
      process.exit(1);
    }
    console.log('Ingest OK');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
