# Tena Link RAG export

Portable Nest RAG engine for another Nest/Node app that already uses Prisma and Postgres.

This package is **decoupled from Tena Link auth**. It does not look up `User` or `LanguageOption`. The host app supplies language, religion/tradition, and a subject id.

Gemini keys stay in server env. Do not put `GEMINI_API_KEY` in a client app.

## What is included

- Nest module: `src/rag/`
- Minimal Prisma wrapper: `src/prisma/` (skip this if the host already has `PrismaService`)
- Schema: `prisma/schema.prisma`
- SQL migrations for pgvector tables
- Ingest + glossary seed scripts
- Runtime corpus: `rag/ingest-ready/` (7 Markdown docs + manifest)
- Eval probes and scoring scripts (no stored run logs)
- `.env.example` with empty secrets

## Host requirements

- NestJS 10
- Postgres with **pgvector**
- Prisma Client generated with the RAG models
- `ConfigModule` and `ThrottlerModule` in the host app
- Server-side `GEMINI_API_KEY`

Install the packages listed in `package.deps.json`.

## Wire into a Nest app

1. Copy `src/rag` into the host `src/`.
2. Merge `prisma/schema.prisma` models into the host schema, or apply the SQL in `prisma/migrations/`.
3. Enable the vector extension: `CREATE EXTENSION IF NOT EXISTS vector;`
4. Run `npx prisma generate`.
5. Copy `rag/ingest-ready` and keep ingest paths, or set `RAG_INGEST_READY_ROOT`.
6. Import `RagModule` in `AppModule`. If the host already has Prisma, change `RagModule` to import that Prisma module and delete `src/prisma` from this package.
7. Copy `.env.example` values into the host private env. Set `GEMINI_API_KEY`. Keep `RAG_ASK_ENABLED=false` until you are ready to test.
8. Wrap `POST /rag/ask` with the host auth guard if the route should not be public.

`RagModule` currently imports the export `PrismaModule`. Example host import:

```ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { RagModule } from './rag/rag.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    RagModule,
  ],
})
export class AppModule {}
```

## Ingest

From the package root, after `DATABASE_URL` and `GEMINI_API_KEY` are set:

```bash
npx prisma migrate deploy
npx ts-node prisma/scripts/rag/seed-glossary.ts
npx ts-node prisma/scripts/rag/ingest.ts
```

Ingest reads only `rag/ingest-ready/` plus `manifest.json`.

## Ask

`POST /rag/ask`

```json
{
  "query": "How does stress affect my menstrual cycle?",
  "languageCode": "en",
  "domain": "clinical",
  "priorTurns": []
}
```

Religion domain:

```json
{
  "query": "What does my faith say about family planning?",
  "languageCode": "en",
  "domain": "religion",
  "religionType": "protestant"
}
```

`tradition` may be sent instead of `religionType`: `catholic` | `muslim` | `protestant`.

Headers:

- `x-rag-subject-id`: stable caller id from the host auth system. Used for rate limit and sticky crisis/dosage refuse.

If that header is missing, the controller uses `req.user.id` when the host guard set it, otherwise the request IP.

Unsupported language codes `wal`, `hdy`, `ktb`, `sid` return 403.

## Behaviour kept from Tena Link

- Fail closed: weak retrieval, bad citations, Gemini errors → refuse + escalate
- English hub: chunks stored and searched in English
- Non-English answers use Gemini Call #2
- English default is extractive unless `RAG_GENERATIVE_ANSWER=true`
- Domain chip: `clinical` | `religion`
- Dosage-intent questions refuse
- Crisis questions return emergency copy

## What this export does not include

- Tena Link JWT / role / verification guards
- Mobile chat UI
- Admin review queue
- Original PDFs and translation workbooks
- `.env` or any Gemini key
