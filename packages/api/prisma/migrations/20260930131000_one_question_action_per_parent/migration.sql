CREATE UNIQUE INDEX "Category_one_question_submission_per_parent_key"
ON "Category"("parentCategoryId")
WHERE "actionType" = 'QUESTION_SUBMISSION' AND "parentCategoryId" IS NOT NULL;
