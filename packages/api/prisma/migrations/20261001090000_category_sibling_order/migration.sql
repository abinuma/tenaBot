ALTER TABLE "Category"
ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

WITH ranked_categories AS (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "parentCategoryId"
    ORDER BY "slug" ASC, "id" ASC
  ) - 1 AS position
  FROM "Category"
)
UPDATE "Category" AS category
SET "sortOrder" = ranked_categories.position
FROM ranked_categories
WHERE category."id" = ranked_categories."id";
