import { CurrencyType, LedgerDirection } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { DailyEnergyService } from "./daily-energy";
import { WalletService } from "./wallet";

type TestWallet = {
  baseEnergy: number;
  bonusEnergy: number;
  coinBalance: number;
  energyShardBalance: number;
  extraEnergyEarnedToday: number;
  lastDailyEnergyRefreshAt: Date;
  level: number;
  pointBalance: number;
  userId: string;
  xpBalance: number;
};

function createDailyEnergyDb(initialWallet: Partial<TestWallet>) {
  let wallet: TestWallet = {
    baseEnergy: 0,
    bonusEnergy: 0,
    coinBalance: 0,
    energyShardBalance: 0,
    extraEnergyEarnedToday: 0,
    lastDailyEnergyRefreshAt: new Date("2026-06-04T08:00:00.000Z"),
    level: 1,
    pointBalance: 0,
    userId: "user-1",
    xpBalance: 0,
    ...initialWallet,
  };
  const ledgerEntries: Array<Record<string, unknown>> = [];

  const db = {
    async $transaction<T>(callback: (tx: unknown) => Promise<T>) {
      return callback({
        ledgerEntry: {
          async create({ data }: { data: Record<string, unknown> }) {
            ledgerEntries.push(data);
            return data;
          },
        },
        wallet: {
          async findUnique() {
            return wallet;
          },
          async findUniqueOrThrow() {
            return wallet;
          },
          async update({ data }: { data: Partial<TestWallet> }) {
            wallet = { ...wallet, ...data };
            return wallet;
          },
        },
      });
    },
  };

  return {
    db,
    ledgerEntries,
    wallet: () => wallet,
  };
}

describe("DailyEnergyService", () => {
  it.each([
    { baseEnergy: 9, bonusEnergy: 0, expectedTotal: 10 },
    { baseEnergy: 9, bonusEnergy: 5, expectedTotal: 15 },
    { baseEnergy: 0, bonusEnergy: 7, expectedTotal: 17 },
  ])(
    "refreshes base Energy to 10 and preserves bonus Energy %#",
    async ({ baseEnergy, bonusEnergy, expectedTotal }) => {
      const fake = createDailyEnergyDb({ baseEnergy, bonusEnergy });
      const walletService = new WalletService(fake.db as never);
      const service = new DailyEnergyService(walletService);

      const result = await service.refreshDailyBaseEnergyIfNeeded(
        "user-1",
        new Date("2026-06-05T08:00:01.000Z"),
      );

      expect(result.claimed).toBe(true);
      expect(fake.wallet()).toMatchObject({
        baseEnergy: 10,
        bonusEnergy,
        coinBalance: 0,
        energyShardBalance: 0,
        pointBalance: 0,
        xpBalance: 0,
      });
      expect(result.wallet.baseEnergy + result.wallet.bonusEnergy).toBe(expectedTotal);
      expect(fake.ledgerEntries).toMatchObject([
        {
          amount: 10 - baseEnergy,
          balanceAfter: expectedTotal,
          currencyType: CurrencyType.ENERGY,
          direction: LedgerDirection.CREDIT,
          metadata: {
            baseEnergyAfter: 10,
            bonusEnergyAfter: bonusEnergy,
            energyBucket: "BASE",
          },
          reason: "DAILY_BASE_ENERGY_REFRESH",
          sourceType: "DAILY_ENERGY",
        },
      ]);
    },
  );

  it("updates the refresh timestamp without a credit ledger entry when base Energy is already full", async () => {
    const fake = createDailyEnergyDb({ baseEnergy: 10, bonusEnergy: 20 });
    const walletService = new WalletService(fake.db as never);
    const service = new DailyEnergyService(walletService);

    const result = await service.refreshDailyBaseEnergyIfNeeded(
      "user-1",
      new Date("2026-06-05T08:00:01.000Z"),
    );

    expect(result.claimed).toBe(true);
    expect(fake.wallet()).toMatchObject({
      baseEnergy: 10,
      bonusEnergy: 20,
    });
    expect(fake.wallet().baseEnergy + fake.wallet().bonusEnergy).toBe(30);
    expect(fake.ledgerEntries).toHaveLength(0);
  });
});
