import {
  CurrencyType,
  EnergyPurchaseProvider,
  EnergyPurchaseStatus,
  LedgerDirection,
  Prisma,
  type EnergyPack,
  type PrismaClient,
} from "@prisma/client";

import { getEconomySettings, type EconomySettings } from "@/lib/economy-config";
import { areDemoToolsEnabled } from "@/lib/auth-config";
import { prisma } from "@/lib/prisma";
import { WalletService } from "@/lib/wallet";

type EnergyStoreDb = Pick<PrismaClient, "$transaction" | "economyConfig" | "energyPack" | "energyPurchase">;

export const defaultEnergyPacks = [
  {
    id: "energy-pack-small",
    title: "Small Pack",
    shardAmount: 3,
    description: "Equals 1 Energy",
    pricePlaceholder: "Price later",
    enabled: false,
  },
  {
    id: "energy-pack-medium",
    title: "Medium Pack",
    shardAmount: 9,
    description: "Equals 3 Energy",
    pricePlaceholder: "Price later",
    enabled: false,
  },
  {
    id: "energy-pack-large",
    title: "Large Pack",
    shardAmount: 30,
    description: "Equals 10 Energy",
    pricePlaceholder: "Price later",
    enabled: false,
  },
] as const;

export type EnergyStoreState = {
  canMockPurchase: boolean;
  paymentsDisabled: boolean;
  packs: EnergyPack[];
  settings: Pick<EconomySettings, "energyShardsPerEnergy" | "energyStoreEnabled" | "energyStoreMockPurchasesEnabled">;
};

const walletService = new WalletService(prisma);

export class EnergyStoreService {
  constructor(private readonly db: EnergyStoreDb = prisma) {}

  async getStoreState(): Promise<EnergyStoreState> {
    const [settings, packs] = await Promise.all([
      getEconomySettings(this.db),
      this.getPacks(),
    ]);
    const canMockPurchase = canUseMockPurchases(settings);

    return {
      canMockPurchase,
      paymentsDisabled: !canMockPurchase,
      packs,
      settings: {
        energyShardsPerEnergy: settings.energyShardsPerEnergy,
        energyStoreEnabled: settings.energyStoreEnabled,
        energyStoreMockPurchasesEnabled: settings.energyStoreMockPurchasesEnabled,
      },
    };
  }

  async getPacks() {
    const packs = await this.db.energyPack.findMany({ orderBy: { shardAmount: "asc" } });

    return packs.length ? packs : fallbackPacks();
  }

  async completeMockPurchase(userId: string, packId: string) {
    return this.db.$transaction(
      async (tx) => {
        const settings = await getEconomySettings(tx);
        const pack = await tx.energyPack.findUnique({ where: { id: packId } });

        if (!pack) {
          throw new Error("Energy Pack is not available.");
        }

        validatePack(pack);

        if (!canUseMockPurchases(settings) || !pack.enabled) {
          return tx.energyPurchase.create({
            data: {
              packId: pack.id,
              provider: EnergyPurchaseProvider.NONE,
              shardAmount: pack.shardAmount,
              status: EnergyPurchaseStatus.DISABLED,
              userId,
            },
          });
        }

        const purchase = await tx.energyPurchase.create({
          data: {
            packId: pack.id,
            provider: EnergyPurchaseProvider.MOCK,
            shardAmount: pack.shardAmount,
            status: EnergyPurchaseStatus.PENDING,
            userId,
          },
        });

        await walletService.applyDelta(tx, {
          amount: pack.shardAmount,
          currencyType: CurrencyType.ENERGY_SHARD,
          direction: LedgerDirection.CREDIT,
          reason: "ENERGY_SHARD_PURCHASE",
          sourceId: purchase.id,
          sourceType: "ENERGY_STORE",
          userId,
        });

        return tx.energyPurchase.update({
          data: { status: EnergyPurchaseStatus.COMPLETED },
          where: { id: purchase.id },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}

export const energyStoreService = new EnergyStoreService();

export function canUseMockPurchases(
  settings: Pick<EconomySettings, "energyStoreEnabled" | "energyStoreMockPurchasesEnabled">,
) {
  const environmentAllowsMock = process.env.NODE_ENV !== "production" || areDemoToolsEnabled();

  return environmentAllowsMock && settings.energyStoreEnabled && settings.energyStoreMockPurchasesEnabled;
}

function validatePack(pack: Pick<EnergyPack, "shardAmount" | "title">) {
  if (!pack.title.trim()) {
    throw new Error("Energy Pack title is required.");
  }

  if (!Number.isInteger(pack.shardAmount) || pack.shardAmount <= 0) {
    throw new Error("Energy Pack shard amount must be positive.");
  }
}

function fallbackPacks(): EnergyPack[] {
  const now = new Date(0);

  return defaultEnergyPacks.map((pack) => ({
    ...pack,
    createdAt: now,
    updatedAt: now,
  }));
}
