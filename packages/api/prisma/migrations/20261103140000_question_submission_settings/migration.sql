ALTER TABLE "Category"
  ADD COLUMN "showQuestionSubmission" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "QuestionSubmissionTranslation" (
  "langCode" TEXT NOT NULL,
  "buttonLabel" TEXT NOT NULL,
  "confirmationMessage" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "QuestionSubmissionTranslation_pkey" PRIMARY KEY ("langCode"),
  CONSTRAINT "QuestionSubmissionTranslation_langCode_fkey"
    FOREIGN KEY ("langCode") REFERENCES "Language"("code") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "QuestionSubmissionTranslation" ("langCode", "buttonLabel", "confirmationMessage", "updatedAt")
SELECT "code", 'Send a question or idea', 'Thank you. Your question or idea has been sent to TenaLink staff for review. Please wait for a response.', CURRENT_TIMESTAMP
FROM "Language" WHERE "code" = 'en';

INSERT INTO "QuestionSubmissionTranslation" ("langCode", "buttonLabel", "confirmationMessage", "updatedAt")
SELECT "code", 'ጥያቄ ወይም ሀሳብ ይላኩ', 'እናመሰግናለን። ጥያቄዎ ወይም ሀሳብዎ ለቴናሊንክ ሰራተኞች ተልኳል። እባክዎ መልስ እስኪደርስዎ ይጠብቁ።', CURRENT_TIMESTAMP
FROM "Language" WHERE "code" = 'am';
