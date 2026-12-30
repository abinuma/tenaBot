-- Cross-replica sticky refuse for RAG crisis / dosage (omitted priorTurns)

CREATE TABLE "rag_sticky_safety" (
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rag_sticky_safety_pkey" PRIMARY KEY ("userId")
);

CREATE INDEX "rag_sticky_safety_expiresAt_idx" ON "rag_sticky_safety"("expiresAt");
