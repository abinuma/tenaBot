ALTER TABLE "Content" ADD COLUMN "audienceGender" TEXT;
ALTER TABLE "Content" ADD CONSTRAINT "Content_audienceGender_check"
  CHECK ("audienceGender" IS NULL OR "audienceGender" IN ('male', 'female'));