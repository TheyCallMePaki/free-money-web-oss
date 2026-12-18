-- Phase 5: Energy Shard Store scaffold.
-- Purchases only ever credit ENERGY_SHARD through the wallet ledger path.

CREATE TYPE "EnergyPurchaseStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'DISABLED');

CREATE TYPE "EnergyPurchaseProvider" AS ENUM ('MOCK', 'NONE', 'FUTURE_PROVIDER');

CREATE TABLE "EnergyPack" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "shardAmount" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "pricePlaceholder" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EnergyPack_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EnergyPurchase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "packId" TEXT NOT NULL,
    "shardAmount" INTEGER NOT NULL,
    "status" "EnergyPurchaseStatus" NOT NULL DEFAULT 'PENDING',
    "provider" "EnergyPurchaseProvider" NOT NULL DEFAULT 'NONE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EnergyPurchase_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EnergyPack_enabled_shardAmount_idx" ON "EnergyPack"("enabled", "shardAmount");

CREATE INDEX "EnergyPurchase_userId_createdAt_idx" ON "EnergyPurchase"("userId", "createdAt");

CREATE INDEX "EnergyPurchase_status_provider_idx" ON "EnergyPurchase"("status", "provider");

ALTER TABLE "EnergyPurchase"
ADD CONSTRAINT "EnergyPurchase_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EnergyPurchase"
ADD CONSTRAINT "EnergyPurchase_packId_fkey"
FOREIGN KEY ("packId") REFERENCES "EnergyPack"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "EnergyPack" ("id", "title", "shardAmount", "description", "pricePlaceholder", "enabled", "updatedAt")
VALUES
  ('energy-pack-small', 'Small Pack', 3, 'Equals 1 Energy for more playtime.', 'Price later', false, CURRENT_TIMESTAMP),
  ('energy-pack-medium', 'Medium Pack', 9, 'Equals 3 Energy for more playtime.', 'Price later', false, CURRENT_TIMESTAMP),
  ('energy-pack-large', 'Large Pack', 30, 'Equals 10 Energy for more playtime.', 'Price later', false, CURRENT_TIMESTAMP);
