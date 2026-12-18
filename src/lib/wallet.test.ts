import { CurrencyType, LedgerDirection } from "@prisma/client";
import { describe, expect, it } from "vitest";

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

function createWalletDb(initialWallet: Partial<TestWallet> = {}, failLedgerCreate = false) {
  let wallet: TestWallet = {
    baseEnergy: 0,
    bonusEnergy: 0,
    coinBalance: 0,
    energyShardBalance: 0,
    extraEnergyEarnedToday: 0,
    lastDailyEnergyRefreshAt: new Date("2026-06-01T00:00:00.000Z"),
    level: 1,
    pointBalance: 0,
    userId: "user-1",
    xpBalance: 0,
    ...initialWallet,
  };
  const ledgerEntries: Array<Record<string, unknown>> = [];

  const db = {
    async $transaction<T>(callback: (tx: unknown) => Promise<T>) {
      const walletSnapshot = { ...wallet };
      const ledgerSnapshot = [...ledgerEntries];

      try {
        return await callback({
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
              return wallet;
            },
            async update({ data }: { data: Partial<TestWallet> }) {
              wallet = { ...wallet, ...data };
              return wallet;
            },
          },
        });
      } catch (error) {
        wallet = walletSnapshot;
        ledgerEntries.splice(0, ledgerEntries.length, ...ledgerSnapshot);
        throw error;
      }
    },
  };

  return {
    db,
    getLedgerEntries: () => ledgerEntries,
    getWallet: () => wallet,
  };
}

describe("WalletService", () => {
  it("credits Points and writes the ledger entry in the same transaction", async () => {
    const fake = createWalletDb();
    const service = new WalletService(fake.db as never);

    await service.creditPoints("user-1", 10, "SIGNUP_BONUS", "AUTH_ONBOARDING", "user-1");

    expect(fake.getWallet().pointBalance).toBe(10);
    expect(fake.getLedgerEntries()).toMatchObject([
      {
        amount: 10,
        balanceAfter: 10,
        currencyType: CurrencyType.POINT,
        direction: LedgerDirection.CREDIT,
        reason: "SIGNUP_BONUS",
      },
    ]);
  });

  it("rolls back the wallet update when ledger creation fails", async () => {
    const fake = createWalletDb({}, true);
    const service = new WalletService(fake.db as never);

    await expect(
      service.creditPoints("user-1", 10, "SIGNUP_BONUS", "AUTH_ONBOARDING", "user-1"),
    ).rejects.toThrow("ledger create failed");

    expect(fake.getWallet().pointBalance).toBe(0);
    expect(fake.getLedgerEntries()).toHaveLength(0);
  });

  it("rejects negative balances", async () => {
    const fake = createWalletDb({ pointBalance: 5 });
    const service = new WalletService(fake.db as never);

    await expect(
      service.debitPoints("user-1", 6, "CAMPAIGN_ENTRY", "CAMPAIGN", "campaign-1"),
    ).rejects.toThrow("Wallet balance cannot become negative.");

    expect(fake.getWallet().pointBalance).toBe(5);
    expect(fake.getLedgerEntries()).toHaveLength(0);
  });

  it("keeps Coins and Points separated with no conversion path", async () => {
    const fake = createWalletDb({ coinBalance: 40, pointBalance: 25 });
    const service = new WalletService(fake.db as never);

    await service.creditCoins("user-1", 10, "SYSTEM_GRANT", "SYSTEM", "coin-grant");
    await service.debitPoints("user-1", 5, "CAMPAIGN_ENTRY", "CAMPAIGN", "entry-1");

    expect(fake.getWallet().coinBalance).toBe(50);
    expect(fake.getWallet().pointBalance).toBe(20);
    expect(fake.getLedgerEntries()).toMatchObject([
      {
        amount: 10,
        currencyType: CurrencyType.COIN,
        direction: LedgerDirection.CREDIT,
      },
      {
        amount: 5,
        currencyType: CurrencyType.POINT,
        direction: LedgerDirection.DEBIT,
      },
    ]);
  });

  it("credits extra Energy into the bonus bucket", async () => {
    const fake = createWalletDb({ baseEnergy: 10, bonusEnergy: 20 });
    const service = new WalletService(fake.db as never);

    await service.creditEnergy("user-1", 2, "MISSION_REWARD", "MISSION", "mission-1");

    expect(fake.getWallet()).toMatchObject({ baseEnergy: 10, bonusEnergy: 22 });
    expect(fake.getLedgerEntries()).toMatchObject([
      {
        amount: 2,
        balanceAfter: 32,
        currencyType: CurrencyType.ENERGY,
        direction: LedgerDirection.CREDIT,
        metadata: {
          baseEnergyAfter: 10,
          bonusEnergyAfter: 22,
          energyBucket: "BONUS",
        },
        reason: "MISSION_REWARD",
      },
    ]);
  });

  it("spends game Energy from base first and then bonus", async () => {
    const fake = createWalletDb({ baseEnergy: 2, bonusEnergy: 5 });
    const service = new WalletService(fake.db as never);

    await service.runInTransaction((tx) => service.spendEnergyForGame(tx, {
      amount: 3,
      sourceId: "session-1",
      userId: "user-1",
    }));

    expect(fake.getWallet()).toMatchObject({ baseEnergy: 0, bonusEnergy: 4 });
    expect(fake.getLedgerEntries()).toMatchObject([
      {
        amount: 2,
        balanceAfter: 5,
        currencyType: CurrencyType.ENERGY,
        direction: LedgerDirection.DEBIT,
        metadata: { energyBucket: "BASE" },
        reason: "GAME_SPEND_BASE",
      },
      {
        amount: 1,
        balanceAfter: 4,
        currencyType: CurrencyType.ENERGY,
        direction: LedgerDirection.DEBIT,
        metadata: { energyBucket: "BONUS" },
        reason: "GAME_SPEND_BONUS",
      },
    ]);
  });

  it("spends only base Energy when enough daily Energy is available", async () => {
    const fake = createWalletDb({ baseEnergy: 5, bonusEnergy: 5 });
    const service = new WalletService(fake.db as never);

    await service.runInTransaction((tx) => service.spendEnergyForGame(tx, {
      amount: 3,
      sourceId: "session-1",
      userId: "user-1",
    }));

    expect(fake.getWallet()).toMatchObject({ baseEnergy: 2, bonusEnergy: 5 });
    expect(fake.getLedgerEntries()).toMatchObject([
      {
        amount: 3,
        balanceAfter: 7,
        metadata: { energyBucket: "BASE" },
        reason: "GAME_SPEND_BASE",
      },
    ]);
  });

  it("updates level when XP is credited", async () => {
    const fake = createWalletDb({ xpBalance: 1900 });
    const service = new WalletService(fake.db as never);

    await service.creditXp("user-1", 100, "GAME_REWARD", "GAME", "session-1");

    expect(fake.getWallet().xpBalance).toBe(2000);
    expect(fake.getWallet().level).toBe(5);
    expect(fake.getLedgerEntries()).toMatchObject([
      {
        amount: 100,
        balanceAfter: 2000,
        currencyType: CurrencyType.XP,
        direction: LedgerDirection.CREDIT,
        reason: "GAME_REWARD",
      },
    ]);
  });
});
