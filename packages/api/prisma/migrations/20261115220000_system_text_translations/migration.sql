-- CreateTable
CREATE TABLE "SystemTextTranslation" (
    "id" TEXT NOT NULL,
    "langCode" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "status" "TranslationStatus" NOT NULL DEFAULT 'PUBLISHED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemTextTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SystemTextTranslation_langCode_key_key" ON "SystemTextTranslation"("langCode", "key");

-- CreateIndex
CREATE INDEX "SystemTextTranslation_langCode_status_idx" ON "SystemTextTranslation"("langCode", "status");

-- CreateIndex
CREATE INDEX "SystemTextTranslation_key_idx" ON "SystemTextTranslation"("key");

-- AddForeignKey
ALTER TABLE "SystemTextTranslation" ADD CONSTRAINT "SystemTextTranslation_langCode_fkey" FOREIGN KEY ("langCode") REFERENCES "Language"("code") ON DELETE CASCADE ON UPDATE CASCADE;
