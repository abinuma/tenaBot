ALTER TYPE "CategoryActionType" ADD VALUE 'QUESTION_SUBMISSION';

ALTER TABLE "Question"
ADD COLUMN "categoryId" TEXT;

ALTER TABLE "Question"
ADD CONSTRAINT "Question_categoryId_fkey"
FOREIGN KEY ("categoryId") REFERENCES "Category"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Question_categoryId_idx" ON "Question"("categoryId");
