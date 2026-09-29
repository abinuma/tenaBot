CREATE TYPE "ProfileOptionType" AS ENUM ('AGE_GROUP', 'RELIGION');

CREATE TABLE "ProfileOption" (
    "id" TEXT NOT NULL,
    "type" "ProfileOptionType" NOT NULL,
    "code" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProfileOption_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ProfileOption_type_code_key" ON "ProfileOption"("type", "code");
CREATE INDEX "ProfileOption_type_isActive_sortOrder_idx" ON "ProfileOption"("type", "isActive", "sortOrder");

CREATE TABLE "ProfileOptionTranslation" (
    "optionId" TEXT NOT NULL,
    "langCode" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProfileOptionTranslation_pkey" PRIMARY KEY ("optionId", "langCode")
);
CREATE INDEX "ProfileOptionTranslation_langCode_idx" ON "ProfileOptionTranslation"("langCode");
ALTER TABLE "ProfileOptionTranslation" ADD CONSTRAINT "ProfileOptionTranslation_optionId_fkey"
  FOREIGN KEY ("optionId") REFERENCES "ProfileOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProfileOptionTranslation" ADD CONSTRAINT "ProfileOptionTranslation_langCode_fkey"
  FOREIGN KEY ("langCode") REFERENCES "Language"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "ProfileOption" ("id", "type", "code", "sortOrder", "updatedAt") VALUES
  ('age-under-18', 'AGE_GROUP', 'under_18', 10, CURRENT_TIMESTAMP),
  ('age-18-24', 'AGE_GROUP', '18_24', 20, CURRENT_TIMESTAMP),
  ('age-25-34', 'AGE_GROUP', '25_34', 30, CURRENT_TIMESTAMP),
  ('age-35-44', 'AGE_GROUP', '35_44', 40, CURRENT_TIMESTAMP),
  ('age-45-plus', 'AGE_GROUP', '45_plus', 50, CURRENT_TIMESTAMP),
  ('religion-protestant', 'RELIGION', 'protestant', 10, CURRENT_TIMESTAMP),
  ('religion-muslim', 'RELIGION', 'muslim', 20, CURRENT_TIMESTAMP),
  ('religion-orthodox', 'RELIGION', 'orthodox', 30, CURRENT_TIMESTAMP),
  ('religion-catholic', 'RELIGION', 'catholic', 40, CURRENT_TIMESTAMP),
  ('religion-other', 'RELIGION', 'other', 50, CURRENT_TIMESTAMP);
