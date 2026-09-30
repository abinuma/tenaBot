CREATE TYPE "CategoryActionType" AS ENUM ('TOPIC', 'APP_DOWNLOAD');

ALTER TABLE "Category"
  ADD COLUMN "actionType" "CategoryActionType" NOT NULL DEFAULT 'TOPIC';
