-- RAG Phase 1: pgvector + documents / chunks / glossary

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE "rag_documents" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "tradition" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "sourceFile" TEXT,
    "sourceLanguage" TEXT,
    "translationMethod" TEXT,
    "scriptureVersion" TEXT,
    "reviewStatus" TEXT,
    "language" TEXT NOT NULL DEFAULT 'en',
    "sourcePages" INTEGER,
    "prepared" TEXT,
    "superseded" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rag_documents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "rag_chunks" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "textEn" TEXT NOT NULL,
    "section" TEXT,
    "page" INTEGER,
    "domain" TEXT NOT NULL,
    "tradition" TEXT,
    "embedding" vector(768),
    "tsv" tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce("textEn", ''))) STORED,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rag_chunks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "rag_glossary_terms" (
    "id" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "canonicalEn" TEXT NOT NULL,
    "synonymsEn" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rag_glossary_terms_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "rag_documents_domain_tradition_idx" ON "rag_documents"("domain", "tradition");
CREATE INDEX "rag_documents_domain_superseded_idx" ON "rag_documents"("domain", "superseded");

CREATE UNIQUE INDEX "rag_chunks_documentId_orderIndex_key" ON "rag_chunks"("documentId", "orderIndex");
CREATE INDEX "rag_chunks_domain_tradition_idx" ON "rag_chunks"("domain", "tradition");

-- HNSW for cosine similarity (Gemini text-embedding-004)
CREATE INDEX "rag_chunks_embedding_hnsw_idx"
  ON "rag_chunks"
  USING hnsw ("embedding" vector_cosine_ops);

-- GIN on generated english tsvector
CREATE INDEX "rag_chunks_tsv_gin_idx"
  ON "rag_chunks"
  USING gin ("tsv");

CREATE UNIQUE INDEX "rag_glossary_terms_domain_canonicalEn_key"
  ON "rag_glossary_terms"("domain", "canonicalEn");
CREATE INDEX "rag_glossary_terms_domain_idx" ON "rag_glossary_terms"("domain");

ALTER TABLE "rag_chunks"
  ADD CONSTRAINT "rag_chunks_documentId_fkey"
  FOREIGN KEY ("documentId") REFERENCES "rag_documents"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
