-- Add split Energy buckets while preserving existing balances.
ALTER TABLE "Wallet"
  ADD COLUMN "baseEnergy" INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN "bonusEnergy" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastDailyEnergyRefreshAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "Wallet"
SET
  "baseEnergy" = LEAST("energyBalance", 10),
  "bonusEnergy" = GREATEST("energyBalance" - 10, 0),
  "lastDailyEnergyRefreshAt" = COALESCE("updatedAt", "createdAt", CURRENT_TIMESTAMP);

ALTER TABLE "Wallet" DROP COLUMN "energyBalance";
