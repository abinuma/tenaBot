ALTER TABLE "Category" ADD COLUMN "sourceLangCode" TEXT;

UPDATE "Category" AS category
SET "sourceLangCode" = (
  SELECT translation."langCode"
  FROM "CategoryTranslation" AS translation
  WHERE translation."categoryId" = category."id"
  ORDER BY translation."createdAt" ASC, translation."id" ASC
  LIMIT 1
)
WHERE EXISTS (
  SELECT 1
  FROM "CategoryTranslation" AS translation
  WHERE translation."categoryId" = category."id"
);

ALTER TABLE "Category"
ADD CONSTRAINT "Category_sourceLangCode_fkey"
FOREIGN KEY ("sourceLangCode") REFERENCES "Language"("code")
ON DELETE RESTRICT ON UPDATE CASCADE;
