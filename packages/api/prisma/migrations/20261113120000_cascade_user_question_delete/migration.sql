-- Deleting a user also removes their submitted questions. Question responses
-- are already configured to cascade from their question.
ALTER TABLE "Question" DROP CONSTRAINT "Question_userId_fkey";

ALTER TABLE "Question"
ADD CONSTRAINT "Question_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
