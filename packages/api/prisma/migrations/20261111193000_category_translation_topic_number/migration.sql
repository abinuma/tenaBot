-- AlterTable
ALTER TABLE "CategoryTranslation" ADD COLUMN "topicNumber" INTEGER NOT NULL DEFAULT 0;

-- Number child categories per parentCategoryId and langCode:
WITH ranked_children AS (
  SELECT
    ct."id",
    ROW_NUMBER() OVER (
      PARTITION BY c."parentCategoryId", ct."langCode"
      ORDER BY ct."sortOrder" ASC, c."slug" ASC, c."id" ASC
    ) AS num
  FROM "CategoryTranslation" ct
  JOIN "Category" c ON ct."categoryId" = c."id"
  WHERE c."parentCategoryId" IS NOT NULL
)
UPDATE "CategoryTranslation" ct
SET "topicNumber" = rc.num
FROM ranked_children rc
WHERE ct."id" = rc."id";

-- Number root categories per gender group and langCode:
WITH ranked_roots AS (
  SELECT
    ct."id",
    ROW_NUMBER() OVER (
      PARTITION BY (
        CASE
          WHEN 'female' = ANY(c."targetGenders") THEN 'F'
          WHEN 'male' = ANY(c."targetGenders") THEN 'M'
          ELSE 'generic'
        END
      ), ct."langCode"
      ORDER BY ct."sortOrder" ASC, c."slug" ASC, c."id" ASC
    ) AS num
  FROM "CategoryTranslation" ct
  JOIN "Category" c ON ct."categoryId" = c."id"
  WHERE c."parentCategoryId" IS NULL
)
UPDATE "CategoryTranslation" ct
SET "topicNumber" = rr.num
FROM ranked_roots rr
WHERE ct."id" = rr."id";
