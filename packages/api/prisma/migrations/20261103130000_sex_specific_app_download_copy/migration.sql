ALTER TABLE "AppDownloadTranslation"
  ADD COLUMN "audienceGender" TEXT NOT NULL DEFAULT 'generic';

ALTER TABLE "AppDownloadTranslation"
  DROP CONSTRAINT "AppDownloadTranslation_pkey";

ALTER TABLE "AppDownloadTranslation"
  ADD CONSTRAINT "AppDownloadTranslation_gender_check"
    CHECK ("audienceGender" IN ('generic', 'male', 'female')),
  ADD CONSTRAINT "AppDownloadTranslation_pkey"
    PRIMARY KEY ("langCode", "audienceGender");