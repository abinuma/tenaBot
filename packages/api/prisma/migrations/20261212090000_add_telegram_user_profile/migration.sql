-- Telegram profile details are captured automatically from ctx.from on each
-- interaction. All columns are nullable so existing user records are preserved.
ALTER TABLE "User"
ADD COLUMN "telegramUserId" TEXT,
ADD COLUMN "telegramUsername" TEXT,
ADD COLUMN "firstName" TEXT,
ADD COLUMN "lastName" TEXT,
ADD COLUMN "phoneNumber" TEXT;
