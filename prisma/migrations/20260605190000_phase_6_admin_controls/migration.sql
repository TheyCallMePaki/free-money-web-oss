-- Phase 6: admin controls, fraud review metadata, and audit trail.

ALTER TABLE "User"
ADD COLUMN "fraudNote" TEXT,
ADD COLUMN "hideFromLeaderboard" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "campaignEntryBlocked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "pointsLocked" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "EconomyConfig"
ADD COLUMN "updatedByAdminId" TEXT;

ALTER TABLE "TaskCompletion"
ADD COLUMN "reviewNote" TEXT;

ALTER TABLE "CampaignWinner"
ADD COLUMN "approvedAt" TIMESTAMP(3),
ADD COLUMN "deliveredAt" TIMESTAMP(3);

ALTER TABLE "FraudFlag"
ADD COLUMN "resolvedAt" TIMESTAMP(3),
ADD COLUMN "resolvedByAdminId" TEXT;

CREATE TABLE "AdminAuditLog" (
  "id" TEXT NOT NULL,
  "adminUserId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "targetType" TEXT NOT NULL,
  "targetId" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AdminAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AdminAuditLog_adminUserId_createdAt_idx" ON "AdminAuditLog"("adminUserId", "createdAt");
CREATE INDEX "AdminAuditLog_targetType_targetId_idx" ON "AdminAuditLog"("targetType", "targetId");

ALTER TABLE "AdminAuditLog"
ADD CONSTRAINT "AdminAuditLog_adminUserId_fkey"
FOREIGN KEY ("adminUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
