ALTER TYPE "TranslationStatus" ADD VALUE IF NOT EXISTS 'UNPUBLISHED';

ALTER TABLE "Content" ADD COLUMN "sourceLangCode" TEXT;

UPDATE "Content" AS content
SET "sourceLangCode" = (
  SELECT translation."langCode"
  FROM "ContentTranslation" AS translation
  WHERE translation."contentId" = content."id"
  ORDER BY translation."createdAt" ASC, translation."id" ASC
  LIMIT 1
)
WHERE EXISTS (
  SELECT 1
  FROM "ContentTranslation" AS translation
  WHERE translation."contentId" = content."id"
);

ALTER TABLE "Content"
ADD CONSTRAINT "Content_sourceLangCode_fkey"
FOREIGN KEY ("sourceLangCode") REFERENCES "Language"("code")
ON DELETE RESTRICT ON UPDATE CASCADE;
