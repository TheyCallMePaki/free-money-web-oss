-- CreateEnum
CREATE TYPE "RewardedAdType" AS ENUM ('AD_15_SEC', 'AD_30_SEC', 'AD_60_SEC');

-- CreateEnum
CREATE TYPE "RewardedAdEventStatus" AS ENUM ('COMPLETED', 'REJECTED');

-- CreateEnum
CREATE TYPE "TaskVerificationType" AS ENUM ('MANUAL', 'AUTO_LATER');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('ACTIVE', 'DISABLED');

-- CreateEnum
CREATE TYPE "TaskCompletionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "RewardedAdEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "adType" "RewardedAdType" NOT NULL,
    "pointsRewarded" INTEGER NOT NULL,
    "energyShardsRewarded" INTEGER NOT NULL,
    "status" "RewardedAdEventStatus" NOT NULL,
    "cooldownUntil" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RewardedAdEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdRewardConfig" (
    "id" TEXT NOT NULL,
    "adType" "RewardedAdType" NOT NULL,
    "durationSeconds" INTEGER NOT NULL,
    "rewardPoints" INTEGER NOT NULL,
    "rewardEnergyShards" INTEGER NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "cooldownMinSeconds" INTEGER NOT NULL,
    "cooldownMaxSeconds" INTEGER NOT NULL,
    "dailyLimit" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdRewardConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "rewardPoints" INTEGER NOT NULL DEFAULT 0,
    "rewardCoins" INTEGER NOT NULL DEFAULT 0,
    "rewardEnergyShards" INTEGER NOT NULL DEFAULT 0,
    "verificationType" "TaskVerificationType" NOT NULL,
    "status" "TaskStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskCompletion" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "TaskCompletionStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedByAdminId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RewardedAdEvent_userId_createdAt_idx" ON "RewardedAdEvent"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "RewardedAdEvent_userId_adType_createdAt_idx" ON "RewardedAdEvent"("userId", "adType", "createdAt");

-- CreateIndex
CREATE INDEX "RewardedAdEvent_status_cooldownUntil_idx" ON "RewardedAdEvent"("status", "cooldownUntil");

-- CreateIndex
CREATE UNIQUE INDEX "AdRewardConfig_adType_key" ON "AdRewardConfig"("adType");

-- CreateIndex
CREATE INDEX "Task_status_verificationType_idx" ON "Task"("status", "verificationType");

-- CreateIndex
CREATE INDEX "TaskCompletion_taskId_status_idx" ON "TaskCompletion"("taskId", "status");

-- CreateIndex
CREATE INDEX "TaskCompletion_userId_createdAt_idx" ON "TaskCompletion"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "RewardedAdEvent" ADD CONSTRAINT "RewardedAdEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskCompletion" ADD CONSTRAINT "TaskCompletion_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskCompletion" ADD CONSTRAINT "TaskCompletion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskCompletion" ADD CONSTRAINT "TaskCompletion_reviewedByAdminId_fkey" FOREIGN KEY ("reviewedByAdminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
