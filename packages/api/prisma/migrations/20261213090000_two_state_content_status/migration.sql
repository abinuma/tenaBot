-- Preserve content records and non-status fields while mapping UNPUBLISHED to DRAFT.
ALTER TYPE "ContentStatus" RENAME TO "ContentStatus_old";

CREATE TYPE "ContentStatus" AS ENUM ('DRAFT', 'PUBLISHED');

ALTER TABLE "Content" ALTER COLUMN "status" DROP DEFAULT;

ALTER TABLE "Content"
  ALTER COLUMN "status" TYPE "ContentStatus"
  USING (CASE "status"::TEXT WHEN 'PUBLISHED' THEN 'PUBLISHED' ELSE 'DRAFT' END)::"ContentStatus";

ALTER TABLE "Content" ALTER COLUMN "status" SET DEFAULT 'DRAFT';

DROP TYPE "ContentStatus_old";
