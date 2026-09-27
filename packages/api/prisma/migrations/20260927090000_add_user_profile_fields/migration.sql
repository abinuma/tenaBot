ALTER TABLE "UserProfile"
ADD COLUMN "age" INTEGER,
ADD COLUMN "religion" TEXT NOT NULL DEFAULT 'Not provided';
