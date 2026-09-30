DROP INDEX IF EXISTS "Category_slug_key";

CREATE UNIQUE INDEX "Category_slug_topic_key"
  ON "Category"("slug")
  WHERE "actionType" = 'TOPIC';
