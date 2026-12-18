import { CurrencyType, LedgerDirection, MissionType, ReferralStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { RetentionService, getMissionPeriodKey } from "./retention";

function createMissionClaimDb(options: { alreadyGrantedPoints?: number; missionType?: MissionType } = {}) {
  const missionType = options.missionType ?? MissionType.DAILY;
  let wallet = {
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
  };
  const mission = {
    rewardCoins: 0,
    rewardEnergy: 0,
    rewardEnergyShards: 0,
    rewardPoints: 5,
    rewardXp: 0,
    type: missionType,
  };
  let progress = {
    claimed: false,
    completed: true,
    id: "progress-1",
    mission,
    periodKey: getMissionPeriodKey(missionType, new Date("2026-06-05T12:00:00.000Z")),
    userId: "user-1",
  };
  const ledgerEntries: Array<Record<string, unknown>> = [];

  const db = {
    async $transaction<T>(callback: (tx: unknown) => Promise<T>) {
      return callback({
        dailyUserState: {
          async upsert() {
            return {};
          },
        },
        ledgerEntry: {
          async aggregate() {
            return { _sum: { amount: options.alreadyGrantedPoints ?? 0 } };
          },
          async create({ data }: { data: Record<string, unknown> }) {
            ledgerEntries.push(data);
            return data;
          },
        },
        missionProgress: {
          async findUnique() {
            return progress;
          },
          async update({ data }: { data: Partial<typeof progress> }) {
            progress = { ...progress, ...data };
            return progress;
          },
        },
        wallet: {
          async findUnique() {
            return wallet;
          },
          async update({ data }: { data: Partial<typeof wallet> }) {
            wallet = { ...wallet, ...data };
            return wallet;
          },
        },
      });
    },
  };

  return { db, ledgerEntries, progress: () => progress, wallet: () => wallet };
}

function createMissionProgressTx() {
  const missions = [
    {
      id: "daily-diamonds",
      rewardCoins: 0,
      rewardEnergy: 0,
      rewardEnergyShards: 0,
      rewardPoints: 8,
      rewardXp: 0,
      status: "ACTIVE",
      targetValue: 10,
      triggerType: "DIAMOND_GRID_DIAMONDS_FOUND",
      type: MissionType.DAILY,
    },
    {
      id: "daily-secure",
      rewardCoins: 0,
      rewardEnergy: 0,
      rewardEnergyShards: 0,
      rewardPoints: 5,
      rewardXp: 0,
      status: "ACTIVE",
      targetValue: 1,
      triggerType: "DIAMOND_GRID_SECURE_REWARD",
      type: MissionType.DAILY,
    },
    {
      id: "weekly-secure",
      rewardCoins: 0,
      rewardEnergy: 0,
      rewardEnergyShards: 0,
      rewardPoints: 50,
      rewardXp: 0,
      status: "ACTIVE",
      targetValue: 10,
      triggerType: "DIAMOND_GRID_SECURE_REWARD",
      type: MissionType.WEEKLY,
    },
  ];
  const progress = new Map<string, { completed: boolean; id: string; missionId: string; periodKey: string; progress: number; userId: string }>();
  const tx = {
    dailyUserState: {
      async upsert() {
        return {};
      },
    },
    gameSession: {
      async count() {
        return 0;
      },
    },
    levelRewardClaim: {
      async findUnique() {
        return null;
      },
    },
    mission: {
      async findMany({ where }: { where: { triggerType: string; type: { in: MissionType[] } } }) {
        return missions.filter((mission) => (
          mission.triggerType === where.triggerType &&
          where.type.in.includes(mission.type)
        ));
      },
    },
    missionProgress: {
      async findUnique({ where }: { where: { userId_missionId_periodKey: { missionId: string; periodKey: string; userId: string } } }) {
        const key = progressKey(where.userId_missionId_periodKey);

        return progress.get(key) ?? null;
      },
      async upsert({
        create,
        update,
        where,
      }: {
        create: { completed: boolean; missionId: string; periodKey: string; progress: number; userId: string };
        update: { completed: boolean; progress: number };
        where: { userId_missionId_periodKey: { missionId: string; periodKey: string; userId: string } };
      }) {
        const key = progressKey(where.userId_missionId_periodKey);
        const existing = progress.get(key);
        const next = existing
          ? { ...existing, ...update }
          : { id: `progress-${progress.size + 1}`, ...create };

        progress.set(key, next);

        return next;
      },
    },
    referral: {
      async findUnique() {
        return null;
      },
    },
  };

  return { progress: () => [...progress.values()], tx };
}

function createReferralTx(completedGames: number) {
  let inviterWallet = {
    baseEnergy: 0,
    bonusEnergy: 0,
    coinBalance: 0,
    energyShardBalance: 0,
    extraEnergyEarnedToday: 0,
    lastDailyEnergyRefreshAt: new Date("2026-06-01T00:00:00.000Z"),
    level: 1,
    pointBalance: 0,
    userId: "inviter-1",
    xpBalance: 0,
  };
  const ledgerEntries: Array<Record<string, unknown>> = [];
  const referrals: Array<Record<string, unknown>> = [];

  const tx = {
    dailyUserState: {
      async upsert() {
        return {};
      },
    },
    gameSession: {
      async count() {
        return completedGames;
      },
    },
    ledgerEntry: {
      async create({ data }: { data: Record<string, unknown> }) {
        ledgerEntries.push(data);
        return data;
      },
    },
    levelRewardClaim: {
      async findUnique() {
        return null;
      },
    },
    mission: {
      async findMany() {
        return [];
      },
    },
    referral: {
      async findUnique() {
        return {
          id: "referral-1",
          invitedUserId: "invited-1",
          inviterUserId: "inviter-1",
          status: ReferralStatus.VERIFIED,
        };
      },
      async update({ data }: { data: Record<string, unknown> }) {
        referrals.push(data);
        return {
          id: "referral-1",
          invitedUserId: "invited-1",
          inviterUserId: "inviter-1",
          ...data,
        };
      },
    },
    wallet: {
      async findUnique() {
        return inviterWallet;
      },
      async findUniqueOrThrow() {
        return inviterWallet;
      },
      async update({ data }: { data: Partial<typeof inviterWallet> }) {
        inviterWallet = { ...inviterWallet, ...data };
        return inviterWallet;
      },
    },
  };

  return { ledgerEntries, referrals, tx, wallet: () => inviterWallet };
}

describe("RetentionService", () => {
  it("claims a Mission reward once and records a Point ledger entry", async () => {
    const fake = createMissionClaimDb();
    const service = new RetentionService(fake.db as never);

    await service.claimMission("user-1", "progress-1", new Date("2026-06-05T12:00:00.000Z"));

    expect(fake.progress().claimed).toBe(true);
    expect(fake.wallet().pointBalance).toBe(5);
    expect(fake.ledgerEntries).toMatchObject([
      {
        amount: 5,
        currencyType: CurrencyType.POINT,
        direction: LedgerDirection.CREDIT,
        reason: "MISSION_REWARD",
      },
    ]);

    await expect(
      service.claimMission("user-1", "progress-1", new Date("2026-06-05T12:05:00.000Z")),
    ).rejects.toThrow("Mission reward has already been claimed.");
  });

  it("blocks daily Mission claims above the daily Point cap", async () => {
    const fake = createMissionClaimDb({ alreadyGrantedPoints: 48 });
    const service = new RetentionService(fake.db as never);

    await expect(
      service.claimMission("user-1", "progress-1", new Date("2026-06-05T12:00:00.000Z")),
    ).rejects.toThrow("Daily mission Point cap reached.");

    expect(fake.progress().claimed).toBe(false);
    expect(fake.wallet().pointBalance).toBe(0);
    expect(fake.ledgerEntries).toHaveLength(0);
  });

  it("blocks weekly Mission claims above the weekly Point cap", async () => {
    const fake = createMissionClaimDb({ alreadyGrantedPoints: 398, missionType: MissionType.WEEKLY });
    const service = new RetentionService(fake.db as never);

    await expect(
      service.claimMission("user-1", "progress-1", new Date("2026-06-05T12:00:00.000Z")),
    ).rejects.toThrow("Weekly mission Point cap reached.");

    expect(fake.progress().claimed).toBe(false);
    expect(fake.wallet().pointBalance).toBe(0);
    expect(fake.ledgerEntries).toHaveLength(0);
  });

  it("updates Diamond Grid mission progress from validated game facts", async () => {
    const fake = createMissionProgressTx();
    const service = new RetentionService({ $transaction: async () => null } as never);

    await service.recordGameCompleted(
      fake.tx as never,
      "user-1",
      "diamond-grid",
      500,
      1,
      1,
      {
        diamondsFound: 6,
        securedDiamondGridReward: true,
      },
      new Date("2026-06-05T12:00:00.000Z"),
    );

    expect(fake.progress()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          completed: false,
          missionId: "daily-diamonds",
          progress: 6,
        }),
        expect.objectContaining({
          completed: true,
          missionId: "daily-secure",
          progress: 1,
        }),
        expect.objectContaining({
          completed: false,
          missionId: "weekly-secure",
          progress: 1,
        }),
      ]),
    );
  });

  it("grants referral Points only after the invited user completes three games", async () => {
    const service = new RetentionService({ $transaction: async () => null } as never);
    const notReady = createReferralTx(2);
    const ready = createReferralTx(3);

    await service.recordGameCompleted(notReady.tx as never, "invited-1", "diamond-grid", 500, 1, 1);
    await service.recordGameCompleted(ready.tx as never, "invited-1", "diamond-grid", 500, 1, 1);

    expect(notReady.wallet().pointBalance).toBe(0);
    expect(notReady.ledgerEntries).toHaveLength(0);
    expect(ready.wallet().pointBalance).toBe(5);
    expect(ready.ledgerEntries).toMatchObject([
      {
        amount: 5,
        currencyType: CurrencyType.POINT,
        direction: LedgerDirection.CREDIT,
        reason: "REFERRAL_REWARD",
      },
    ]);
  });
});

function progressKey(input: { missionId: string; periodKey: string; userId: string }) {
  return `${input.userId}:${input.missionId}:${input.periodKey}`;
}
