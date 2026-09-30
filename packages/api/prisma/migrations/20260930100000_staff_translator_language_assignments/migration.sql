CREATE TABLE "StaffLanguageAssignment" (
    "staffId" TEXT NOT NULL,
    "langCode" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffLanguageAssignment_pkey" PRIMARY KEY ("staffId", "langCode")
);

CREATE INDEX "StaffLanguageAssignment_langCode_idx"
    ON "StaffLanguageAssignment"("langCode");

ALTER TABLE "StaffLanguageAssignment"
    ADD CONSTRAINT "StaffLanguageAssignment_staffId_fkey"
    FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "StaffLanguageAssignment"
    ADD CONSTRAINT "StaffLanguageAssignment_langCode_fkey"
    FOREIGN KEY ("langCode") REFERENCES "Language"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
