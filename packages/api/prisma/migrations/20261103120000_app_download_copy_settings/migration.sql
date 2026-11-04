CREATE TABLE "AppDownloadTranslation" (
  "langCode" TEXT NOT NULL,
  "prompt" TEXT NOT NULL,
  "appStoreLabel" TEXT NOT NULL,
  "playStoreLabel" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AppDownloadTranslation_pkey" PRIMARY KEY ("langCode"),
  CONSTRAINT "AppDownloadTranslation_langCode_fkey"
    FOREIGN KEY ("langCode") REFERENCES "Language"("code") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "AppDownloadTranslation" ("langCode", "prompt", "appStoreLabel", "playStoreLabel", "updatedAt")
SELECT "code", 'Choose where to get the TenaLink mobile app:', 'App Store', 'Google Play', CURRENT_TIMESTAMP
FROM "Language" WHERE "code" = 'en';

INSERT INTO "AppDownloadTranslation" ("langCode", "prompt", "appStoreLabel", "playStoreLabel", "updatedAt")
SELECT "code", 'የቴናሊንክ መተግበሪያን ለማግኘት የሚፈልጉትን መደብር ይምረጡ፦', 'App Store', 'Google Play', CURRENT_TIMESTAMP
FROM "Language" WHERE "code" = 'am';