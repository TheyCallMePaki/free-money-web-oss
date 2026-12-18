-- CreateEnum
CREATE TYPE "ChestType" AS ENUM ('DAILY', 'MISSION', 'WEEKLY');

-- AlterTable
ALTER TABLE "OtpChallenge"
  ADD COLUMN "referralCode" TEXT,
  ADD COLUMN "requestIp" TEXT,
  ADD COLUMN "deviceFingerprint" TEXT;

-- AlterTable
ALTER TABLE "DailyUserState" ADD COLUMN "gamesCompleted" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Mission" ADD COLUMN "slug" TEXT;

UPDATE "Mission"
SET "slug" = lower(regexp_replace("title", '[^a-zA-Z0-9]+', '-', 'g'))
WHERE "slug" IS NULL;

ALTER TABLE "Mission" ALTER COLUMN "slug" SET NOT NULL;

-- AlterTable
ALTER TABLE "Referral"
  ADD COLUMN "invitedPhoneHash" TEXT,
  ADD COLUMN "signupIp" TEXT,
  ADD COLUMN "deviceFingerprint" TEXT,
  ADD COLUMN "verifiedAt" TIMESTAMP(3),
  ADD COLUMN "activeAt" TIMESTAMP(3),
  ADD COLUMN "rewardedAt" TIMESTAMP(3);

UPDATE "Referral"
SET "invitedPhoneHash" = "invitedUserId"
WHERE "invitedPhoneHash" IS NULL;

ALTER TABLE "Referral" ALTER COLUMN "invitedPhoneHash" SET NOT NULL;

-- CreateTable
CREATE TABLE "UserStreakState" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "currentDay" INTEGER NOT NULL DEFAULT 0,
    "lastClaimedPeriodKey" TEXT,
    "lastClaimedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserStreakState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChestClaim" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "chestType" "ChestType" NOT NULL,
    "periodKey" TEXT NOT NULL,
    "rewardPoints" INTEGER NOT NULL DEFAULT 0,
    "rewardCoins" INTEGER NOT NULL DEFAULT 0,
    "rewardXp" INTEGER NOT NULL DEFAULT 0,
    "rewardEnergy" INTEGER NOT NULL DEFAULT 0,
    "rewardEnergyShards" INTEGER NOT NULL DEFAULT 0,
    "rewardCosmetic" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChestClaim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LevelRewardClaim" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "levelName" TEXT NOT NULL,
    "rewardPoints" INTEGER NOT NULL DEFAULT 0,
    "rewardCoins" INTEGER NOT NULL DEFAULT 0,
    "rewardBadge" TEXT,
    "rewardProfileFrame" TEXT,
    "rewardTitle" TEXT,
    "claimedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LevelRewardClaim_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Mission_slug_key" ON "Mission"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "UserStreakState_userId_key" ON "UserStreakState"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ChestClaim_userId_chestType_periodKey_key" ON "ChestClaim"("userId", "chestType", "periodKey");

-- CreateIndex
CREATE INDEX "ChestClaim_chestType_periodKey_idx" ON "ChestClaim"("chestType", "periodKey");

-- CreateIndex
CREATE UNIQUE INDEX "LevelRewardClaim_userId_level_key" ON "LevelRewardClaim"("userId", "level");

-- CreateIndex
CREATE INDEX "LevelRewardClaim_level_idx" ON "LevelRewardClaim"("level");

-- CreateIndex
CREATE UNIQUE INDEX "Referral_invitedPhoneHash_key" ON "Referral"("invitedPhoneHash");

-- AddForeignKey
ALTER TABLE "UserStreakState" ADD CONSTRAINT "UserStreakState_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChestClaim" ADD CONSTRAINT "ChestClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LevelRewardClaim" ADD CONSTRAINT "LevelRewardClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
