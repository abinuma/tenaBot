-- Root welcome text is now maintained in packages/bot/src/data/rootWelcomeText.js.
DELETE FROM "Content"
WHERE "contentType" = 'INTRODUCTION'
  AND "categoryId" IS NULL;

ALTER TABLE "Content"
  DROP CONSTRAINT IF EXISTS "Content_audienceGender_check",
  DROP COLUMN IF EXISTS "audienceGender";

ALTER TABLE "Content"
  ALTER COLUMN "categoryId" SET NOT NULL;
