-- AlterTable
ALTER TABLE "CategoryTranslation" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- Populate existing sortOrder from Category
WITH ranked_translations AS (
  SELECT
    ct."id",
    ROW_NUMBER() OVER (
      PARTITION BY c."parentCategoryId", ct."langCode"
      ORDER BY c."sortOrder" ASC, c."slug" ASC, c."id" ASC
    ) - 1 AS position
  FROM "CategoryTranslation" ct
  JOIN "Category" c ON ct."categoryId" = c."id"
)
UPDATE "CategoryTranslation" ct
SET "sortOrder" = rt.position
FROM ranked_translations rt
WHERE ct."id" = rt."id";
