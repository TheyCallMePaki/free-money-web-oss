-- Add winner selection audit fields and enforce one winner per campaign.
ALTER TABLE "CampaignWinner"
  ADD COLUMN "selectedByAdminId" TEXT,
  ADD COLUMN "selectionSource" TEXT NOT NULL DEFAULT 'ADMIN_RANDOM',
  ADD COLUMN "selectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

DROP INDEX "CampaignWinner_campaignId_idx";

CREATE UNIQUE INDEX "CampaignWinner_campaignId_key" ON "CampaignWinner"("campaignId");

CREATE INDEX "CampaignWinner_selectedByAdminId_selectedAt_idx" ON "CampaignWinner"("selectedByAdminId", "selectedAt");
