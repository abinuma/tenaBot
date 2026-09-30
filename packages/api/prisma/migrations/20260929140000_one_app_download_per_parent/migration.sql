-- Keep one app-download action under each parent. Prefer an active option,
-- then the oldest; preserve any additional records as inactive regular topics.
WITH ranked_download_options AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "parentCategoryId"
      ORDER BY "isActive" DESC, "createdAt" ASC, "id" ASC
    ) AS position
  FROM "Category"
  WHERE "actionType" = 'APP_DOWNLOAD'
    AND "parentCategoryId" IS NOT NULL
)
UPDATE "Category" AS category
SET "actionType" = 'TOPIC', "isActive" = false
FROM ranked_download_options AS ranked
WHERE category."id" = ranked."id"
  AND ranked.position > 1;

CREATE UNIQUE INDEX "Category_one_app_download_per_parent_key"
  ON "Category"("parentCategoryId")
  WHERE "actionType" = 'APP_DOWNLOAD' AND "parentCategoryId" IS NOT NULL;
