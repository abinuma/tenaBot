UPDATE "ContentTranslation" AS translation
SET "status" = CASE
  WHEN translation."status" = 'PUBLISHED'::"TranslationStatus" THEN 'PUBLISHED'::"TranslationStatus"
  ELSE 'UNPUBLISHED'::"TranslationStatus"
END;

UPDATE "ContentTranslation" AS translation
SET "status" = CASE
  WHEN content."status" = 'PUBLISHED'::"ContentStatus" THEN 'PUBLISHED'::"TranslationStatus"
  ELSE 'UNPUBLISHED'::"TranslationStatus"
END
FROM "Content" AS content
WHERE translation."contentId" = content."id"
  AND content."sourceLangCode" = translation."langCode";

CREATE TYPE "TranslationStatus_new" AS ENUM ('PUBLISHED', 'UNPUBLISHED');

ALTER TABLE "ContentTranslation" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "ContentTranslation"
  ALTER COLUMN "status" TYPE "TranslationStatus_new"
  USING ("status"::text::"TranslationStatus_new");

DROP TYPE "TranslationStatus";
ALTER TYPE "TranslationStatus_new" RENAME TO "TranslationStatus";
ALTER TABLE "ContentTranslation" ALTER COLUMN "status" SET DEFAULT 'UNPUBLISHED';
