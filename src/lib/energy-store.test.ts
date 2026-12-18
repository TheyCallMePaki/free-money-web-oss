import { CurrencyType, EnergyPurchaseProvider, EnergyPurchaseStatus, LedgerDirection } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EnergyStoreService } from "./energy-store";

type TestWallet = {
  energyShardBalance: number;
  userId: string;
};

const enabledConfig = [
  { key: "energyStoreEnabled", value: true },
  { key: "energyStoreMockPurchasesEnabled", value: true },
];

function createStoreDb({
  enabled = true,
  failLedgerCreate = false,
}: {
  enabled?: boolean;
  failLedgerCreate?: boolean;
} = {}) {
  let wallet: TestWallet = { energyShardBalance: 0, userId: "user-1" };
  const purchases: Array<Record<string, unknown>> = [];
  const ledgerEntries: Array<Record<string, unknown>> = [];
  const campaignEntries: Array<Record<string, unknown>> = [];
  const pack = {
    createdAt: new Date(0),
    description: "Equals 1 Energy",
    enabled,
    id: "energy-pack-small",
    pricePlaceholder: "Price later",
    shardAmount: 3,
    title: "Small Pack",
    updatedAt: new Date(0),
  };

  const db = {
    energyPack: {
      async findMany() {
        return [pack];
      },
    },
    async $transaction<T>(callback: (tx: unknown) => Promise<T>) {
      const walletSnapshot = { ...wallet };
      const purchasesSnapshot = [...purchases];
      const ledgerSnapshot = [...ledgerEntries];

      try {
        return await callback({
          economyConfig: {
            async findMany() {
              return enabledConfig;
            },
          },
          energyPack: {
            async findUnique() {
              return pack;
            },
          },
          energyPurchase: {
            async create({ data }: { data: Record<string, unknown> }) {
              const purchase = { id: `purchase-${purchases.length + 1}`, ...data };
              purchases.push(purchase);
              return purchase;
            },
            async update({ data, where }: { data: Record<string, unknown>; where: { id: string } }) {
              const index = purchases.findIndex((purchase) => purchase.id === where.id);
              purchases[index] = { ...purchases[index], ...data };
              return purchases[index];
            },
          },
          campaignEntry: {
            async create({ data }: { data: Record<string, unknown> }) {
              campaignEntries.push(data);
              return data;
            },
          },
          ledgerEntry: {
            async create({ data }: { data: Record<string, unknown> }) {
              if (failLedgerCreate) {
                throw new Error("ledger create failed");
              }

              ledgerEntries.push(data);
              return data;
            },
          },
          wallet: {
            async findUnique() {
              return {
                baseEnergy: 0,
                bonusEnergy: 0,
                coinBalance: 0,
                energyShardBalance: wallet.energyShardBalance,
                extraEnergyEarnedToday: 0,
                lastDailyEnergyRefreshAt: new Date("2026-06-01T00:00:00.000Z"),
                level: 1,
                pointBalance: 0,
                userId: wallet.userId,
                xpBalance: 0,
              };
            },
            async update({ data }: { data: Partial<TestWallet> }) {
              wallet = { ...wallet, ...data };
              return wallet;
            },
          },
        });
      } catch (error) {
        wallet = walletSnapshot;
        purchases.splice(0, purchases.length, ...purchasesSnapshot);
        ledgerEntries.splice(0, ledgerEntries.length, ...ledgerSnapshot);
        throw error;
      }
    },
  };

  return {
    db,
    getLedgerEntries: () => ledgerEntries,
    getPurchases: () => purchases,
    getCampaignEntries: () => campaignEntries,
    getWallet: () => wallet,
  };
}

describe("EnergyStoreService", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("credits only Energy Shards through the ledger in development mock mode", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const fake = createStoreDb();
    const service = new EnergyStoreService(fake.db as never);

    await service.completeMockPurchase("user-1", "energy-pack-small");

    expect(fake.getWallet().energyShardBalance).toBe(3);
    expect(fake.getLedgerEntries()).toMatchObject([
      {
        amount: 3,
        balanceAfter: 3,
        currencyType: CurrencyType.ENERGY_SHARD,
        direction: LedgerDirection.CREDIT,
        reason: "ENERGY_SHARD_PURCHASE",
        sourceType: "ENERGY_STORE",
      },
    ]);
    expect(fake.getLedgerEntries()).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ currencyType: CurrencyType.POINT }),
        expect.objectContaining({ currencyType: CurrencyType.COIN }),
      ]),
    );
    expect(fake.getCampaignEntries()).toHaveLength(0);
    expect(fake.getPurchases()).toMatchObject([
      {
        provider: EnergyPurchaseProvider.MOCK,
        shardAmount: 3,
        status: EnergyPurchaseStatus.COMPLETED,
      },
    ]);
  });

  it("never credits Points, Coins, entries, reward chances, discounts, or boxes from an Energy Store purchase", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const fake = createStoreDb();
    const service = new EnergyStoreService(fake.db as never);

    await service.completeMockPurchase("user-1", "energy-pack-small");

    expect(fake.getLedgerEntries()).toHaveLength(1);
    expect(fake.getLedgerEntries()[0]).toMatchObject({
      currencyType: CurrencyType.ENERGY_SHARD,
      reason: "ENERGY_SHARD_PURCHASE",
      sourceType: "ENERGY_STORE",
    });
    expect(fake.getLedgerEntries()[0]).not.toMatchObject({ currencyType: CurrencyType.POINT });
    expect(fake.getLedgerEntries()[0]).not.toMatchObject({ currencyType: CurrencyType.COIN });
    expect(fake.getCampaignEntries()).toHaveLength(0);
    expect(fake.getPurchases()[0]).not.toHaveProperty("prizeChances");
    expect(fake.getPurchases()[0]).not.toHaveProperty("campaignDiscount");
    expect(fake.getPurchases()[0]).not.toHaveProperty("rewardBoxes");
  });

  it("does not credit shards when the pack is disabled", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const fake = createStoreDb({ enabled: false });
    const service = new EnergyStoreService(fake.db as never);

    const purchase = await service.completeMockPurchase("user-1", "energy-pack-small");

    expect(fake.getWallet().energyShardBalance).toBe(0);
    expect(fake.getLedgerEntries()).toHaveLength(0);
    expect(purchase).toMatchObject({ status: EnergyPurchaseStatus.DISABLED });
    expect(fake.getPurchases()).toMatchObject([
      {
        provider: EnergyPurchaseProvider.NONE,
        shardAmount: 3,
        status: EnergyPurchaseStatus.DISABLED,
      },
    ]);
  });

  it("rolls back the purchase when the ledger write fails", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const fake = createStoreDb({ failLedgerCreate: true });
    const service = new EnergyStoreService(fake.db as never);

    await expect(service.completeMockPurchase("user-1", "energy-pack-small")).rejects.toThrow("ledger create failed");

    expect(fake.getWallet().energyShardBalance).toBe(0);
    expect(fake.getLedgerEntries()).toHaveLength(0);
    expect(fake.getPurchases()).toHaveLength(0);
  });

  it("allows mock purchases on Vercel only when demo tools are enabled", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEMO_TOOLS_ENABLED", "true");
    const fake = createStoreDb();
    const service = new EnergyStoreService(fake.db as never);

    await service.completeMockPurchase("user-1", "energy-pack-small");

    expect(fake.getWallet().energyShardBalance).toBe(3);
    expect(fake.getLedgerEntries()).toMatchObject([
      {
        currencyType: CurrencyType.ENERGY_SHARD,
        direction: LedgerDirection.CREDIT,
      },
    ]);
  });

  it("blocks production mock purchases when demo tools are disabled", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEMO_TOOLS_ENABLED", "false");
    vi.stubEnv("ENABLE_DEMO_LOGIN", "false");
    const fake = createStoreDb();
    const service = new EnergyStoreService(fake.db as never);

    const purchase = await service.completeMockPurchase("user-1", "energy-pack-small");

    expect(purchase).toMatchObject({ status: EnergyPurchaseStatus.DISABLED });
    expect(fake.getWallet().energyShardBalance).toBe(0);
    expect(fake.getLedgerEntries()).toHaveLength(0);
  });
});
