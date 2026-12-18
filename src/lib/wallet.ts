import {
  CurrencyType,
  LedgerDirection,
  LedgerStatus,
  Prisma,
  type Wallet,
  type PrismaClient,
} from "@prisma/client";

import { getEconomySettings } from "@/lib/economy-config";
import { calculateLevelFromXp } from "@/lib/levels";
import { prisma } from "@/lib/prisma";

type WalletDb = Pick<PrismaClient, "$transaction">;
type WalletTx = Prisma.TransactionClient;

type WalletReason =
  | "SIGNUP_BONUS"
  | "DAILY_BASE_ENERGY_REFRESH"
  | "ENERGY_SHARD_REFILL"
  | "MISSION_REWARD"
  | "STREAK_REWARD"
  | "CHEST_REWARD"
  | "REFERRAL_REWARD"
  | "LEVEL_REWARD"
  | "GAME_REWARD"
  | "GAME_SPEND_BASE"
  | "GAME_SPEND_BONUS"
  | "CAMPAIGN_ENTRY"
  | "REWARD_VIDEO_REWARD"
  | "TASK_REWARD"
  | "ENERGY_SHARD_PURCHASE"
  | "SYSTEM_GRANT"
  | "ADMIN_BASE_ENERGY"
  | "ADMIN_BONUS_ENERGY"
  | "DEMO_BONUS_ENERGY"
  | "ADMIN_ADJUSTMENT";

type WalletSourceType =
  | "AUTH_ONBOARDING"
  | "DAILY_ENERGY"
  | "ENERGY_SHARD_REFILL"
  | "MISSION"
  | "STREAK"
  | "CHEST"
  | "REFERRAL"
  | "LEVEL"
  | "GAME"
  | "CAMPAIGN"
  | "REWARD_VIDEO"
  | "TASK"
  | "ENERGY_STORE"
  | "SYSTEM"
  | "ADMIN_ADJUSTMENT"
  | "DEMO_TOOL";

type WalletMutation = {
  userId: string;
  amount: number;
  reason: WalletReason;
  sourceType: WalletSourceType;
  sourceId?: string | null;
  direction: LedgerDirection;
  currencyType: CurrencyType;
  energyBucket?: EnergyBucket;
  metadata?: Prisma.InputJsonValue;
};

type WalletField =
  | "coinBalance"
  | "pointBalance"
  | "xpBalance"
  | "energyShardBalance";

type EnergyBucket = "BASE" | "BONUS";

const walletFieldByCurrency: Record<Exclude<CurrencyType, typeof CurrencyType.ENERGY>, WalletField> = {
  [CurrencyType.ENERGY_SHARD]: "energyShardBalance",
  [CurrencyType.COIN]: "coinBalance",
  [CurrencyType.POINT]: "pointBalance",
  [CurrencyType.XP]: "xpBalance",
};

const dailyEnergyRefreshIntervalMs = 24 * 60 * 60 * 1000;

export class WalletService {
  constructor(private readonly db: WalletDb = prisma) {}

  creditEnergy(userId: string, amount: number, reason: WalletReason, sourceType: WalletSourceType, sourceId?: string | null) {
    return this.run((tx) =>
      this.applyDelta(tx, {
        amount,
        currencyType: CurrencyType.ENERGY,
        direction: LedgerDirection.CREDIT,
        reason,
        sourceId,
        sourceType,
        userId,
      }),
    );
  }

  debitEnergy(userId: string, amount: number, reason: WalletReason, sourceType: WalletSourceType, sourceId?: string | null) {
    return this.run((tx) =>
      this.applyDelta(tx, {
        amount,
        currencyType: CurrencyType.ENERGY,
        direction: LedgerDirection.DEBIT,
        reason,
        sourceId,
        sourceType,
        userId,
      }),
    );
  }

  creditCoins(userId: string, amount: number, reason: WalletReason, sourceType: WalletSourceType, sourceId?: string | null) {
    return this.run((tx) =>
      this.applyDelta(tx, {
        amount,
        currencyType: CurrencyType.COIN,
        direction: LedgerDirection.CREDIT,
        reason,
        sourceId,
        sourceType,
        userId,
      }),
    );
  }

  debitCoins(userId: string, amount: number, reason: WalletReason, sourceType: WalletSourceType, sourceId?: string | null) {
    return this.run((tx) =>
      this.applyDelta(tx, {
        amount,
        currencyType: CurrencyType.COIN,
        direction: LedgerDirection.DEBIT,
        reason,
        sourceId,
        sourceType,
        userId,
      }),
    );
  }

  creditPoints(userId: string, amount: number, reason: WalletReason, sourceType: WalletSourceType, sourceId?: string | null) {
    return this.run((tx) =>
      this.applyDelta(tx, {
        amount,
        currencyType: CurrencyType.POINT,
        direction: LedgerDirection.CREDIT,
        reason,
        sourceId,
        sourceType,
        userId,
      }),
    );
  }

  debitPoints(userId: string, amount: number, reason: WalletReason, sourceType: WalletSourceType, sourceId?: string | null) {
    return this.run((tx) =>
      this.applyDelta(tx, {
        amount,
        currencyType: CurrencyType.POINT,
        direction: LedgerDirection.DEBIT,
        reason,
        sourceId,
        sourceType,
        userId,
      }),
    );
  }

  creditXp(userId: string, amount: number, reason: WalletReason, sourceType: WalletSourceType, sourceId?: string | null) {
    return this.run((tx) =>
      this.applyDelta(tx, {
        amount,
        currencyType: CurrencyType.XP,
        direction: LedgerDirection.CREDIT,
        reason,
        sourceId,
        sourceType,
        userId,
      }),
    );
  }

  creditEnergyShards(userId: string, amount: number, reason: WalletReason, sourceType: WalletSourceType, sourceId?: string | null) {
    return this.run((tx) =>
      this.applyDelta(tx, {
        amount,
        currencyType: CurrencyType.ENERGY_SHARD,
        direction: LedgerDirection.CREDIT,
        reason,
        sourceId,
        sourceType,
        userId,
      }),
    );
  }

  convertEnergyShardsToEnergy(userId: string) {
    return this.run(async (tx) => {
      const wallet = await this.requireWallet(tx, userId);
      const settings = await getEconomySettings(tx);

      if (wallet.energyShardBalance < settings.energyShardsPerEnergy) {
        throw new Error("Not enough Energy Shards to convert.");
      }

      const sourceId = `${userId}:${Date.now()}`;

      await this.applyDelta(tx, {
        amount: settings.energyShardsPerEnergy,
        currencyType: CurrencyType.ENERGY_SHARD,
        direction: LedgerDirection.DEBIT,
        reason: "ENERGY_SHARD_REFILL",
        sourceId,
        sourceType: "ENERGY_SHARD_REFILL",
        userId,
      });

      return this.applyDelta(tx, {
        amount: 1,
        currencyType: CurrencyType.ENERGY,
        direction: LedgerDirection.CREDIT,
        reason: "ENERGY_SHARD_REFILL",
        sourceId,
        sourceType: "ENERGY_SHARD_REFILL",
        userId,
      });
    });
  }

  async spendEnergyForGame(tx: WalletTx, input: { amount: number; sourceId: string; userId: string }) {
    assertPositiveInteger(input.amount);

    const wallet = await this.requireWallet(tx, input.userId);
    const totalEnergy = getTotalEnergy(wallet);

    if (totalEnergy < input.amount) {
      throw new Error("Not enough Energy.");
    }

    const baseSpend = Math.min(wallet.baseEnergy, input.amount);
    const bonusSpend = input.amount - baseSpend;
    let updatedWallet = wallet;

    if (baseSpend > 0) {
      updatedWallet = await this.applyDelta(tx, {
        amount: baseSpend,
        currencyType: CurrencyType.ENERGY,
        direction: LedgerDirection.DEBIT,
        energyBucket: "BASE",
        reason: "GAME_SPEND_BASE",
        sourceId: input.sourceId,
        sourceType: "GAME",
        userId: input.userId,
      });
    }

    if (bonusSpend > 0) {
      updatedWallet = await this.applyDelta(tx, {
        amount: bonusSpend,
        currencyType: CurrencyType.ENERGY,
        direction: LedgerDirection.DEBIT,
        energyBucket: "BONUS",
        reason: "GAME_SPEND_BONUS",
        sourceId: input.sourceId,
        sourceType: "GAME",
        userId: input.userId,
      });
    }

    return updatedWallet;
  }

  async refreshDailyBaseEnergyIfNeeded(tx: WalletTx, userId: string, now = new Date()) {
    const wallet = await this.requireWallet(tx, userId);

    if (now.getTime() - wallet.lastDailyEnergyRefreshAt.getTime() < dailyEnergyRefreshIntervalMs) {
      return {
        refreshed: false,
        wallet,
      };
    }

    const settings = await getEconomySettings(tx);
    const oldBaseEnergy = wallet.baseEnergy;
    const newBaseEnergy = settings.dailyEnergy;
    let updatedWallet = wallet;

    if (newBaseEnergy > oldBaseEnergy) {
      updatedWallet = await this.applyDelta(tx, {
        amount: newBaseEnergy - oldBaseEnergy,
        currencyType: CurrencyType.ENERGY,
        direction: LedgerDirection.CREDIT,
        energyBucket: "BASE",
        reason: "DAILY_BASE_ENERGY_REFRESH",
        sourceId: `${userId}:${now.toISOString()}`,
        sourceType: "DAILY_ENERGY",
        userId,
      });
    }

    updatedWallet = await tx.wallet.update({
      data: { lastDailyEnergyRefreshAt: now },
      where: { userId },
    });

    return {
      refreshed: true,
      wallet: updatedWallet,
    };
  }

  runInTransaction<T>(callback: (tx: WalletTx) => Promise<T>) {
    return this.run(callback);
  }

  applyDelta(tx: WalletTx, mutation: WalletMutation) {
    assertPositiveInteger(mutation.amount);
    validateMutation(mutation);

    return this.applyDeltaUnchecked(tx, mutation);
  }

  private async run<T>(callback: (tx: WalletTx) => Promise<T>) {
    return this.db.$transaction(callback, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  }

  private async applyDeltaUnchecked(tx: WalletTx, mutation: WalletMutation) {
    const wallet = await this.requireWallet(tx, mutation.userId);
    if (mutation.currencyType === CurrencyType.ENERGY) {
      return this.applyEnergyDeltaUnchecked(tx, wallet, mutation);
    }

    const field = walletFieldByCurrency[mutation.currencyType];
    const currentBalance = wallet[field];
    const balanceAfter =
      mutation.direction === LedgerDirection.CREDIT
        ? currentBalance + mutation.amount
        : currentBalance - mutation.amount;

    if (balanceAfter < 0) {
      throw new Error("Wallet balance cannot become negative.");
    }

    if (mutation.currencyType === CurrencyType.POINT && mutation.direction === LedgerDirection.DEBIT) {
      await this.assertPointsAvailable(tx, mutation.userId);
    }

    const updateData: Prisma.WalletUpdateInput = {
      [field]: balanceAfter,
    };

    if (mutation.currencyType === CurrencyType.XP) {
      updateData.level = calculateLevelFromXp(balanceAfter);
    }

    const updatedWallet = await tx.wallet.update({
      data: updateData,
      where: { userId: mutation.userId },
    });

    await tx.ledgerEntry.create({
      data: {
        amount: mutation.amount,
        balanceAfter,
        currencyType: mutation.currencyType,
        direction: mutation.direction,
        idempotencyKey: buildIdempotencyKey(mutation),
        metadata: mutation.metadata,
        reason: mutation.reason,
        sourceId: mutation.sourceId,
        sourceType: mutation.sourceType,
        status: LedgerStatus.APPROVED,
        userId: mutation.userId,
      },
    });

    return updatedWallet;
  }

  private async applyEnergyDeltaUnchecked(tx: WalletTx, wallet: Wallet, mutation: WalletMutation) {
    const bucket = mutation.energyBucket ?? inferEnergyBucket(mutation);
    const currentBucketBalance = bucket === "BASE" ? wallet.baseEnergy : wallet.bonusEnergy;
    const nextBucketBalance =
      mutation.direction === LedgerDirection.CREDIT
        ? currentBucketBalance + mutation.amount
        : currentBucketBalance - mutation.amount;

    if (nextBucketBalance < 0) {
      throw new Error("Wallet balance cannot become negative.");
    }

    if (bucket === "BASE") {
      await this.assertBaseEnergyCap(tx, nextBucketBalance);
    }

    const updateData: Prisma.WalletUpdateInput = {
      [bucket === "BASE" ? "baseEnergy" : "bonusEnergy"]: nextBucketBalance,
    };

    if (bucket === "BONUS" && mutation.direction === LedgerDirection.CREDIT) {
      updateData.extraEnergyEarnedToday = wallet.extraEnergyEarnedToday + mutation.amount;
    }

    const updatedWallet = await tx.wallet.update({
      data: updateData,
      where: { userId: mutation.userId },
    });
    const balanceAfter = getTotalEnergy(updatedWallet);

    await tx.ledgerEntry.create({
      data: {
        amount: mutation.amount,
        balanceAfter,
        currencyType: mutation.currencyType,
        direction: mutation.direction,
        idempotencyKey: buildIdempotencyKey(mutation),
        metadata: {
          ...(isJsonObject(mutation.metadata) ? mutation.metadata : {}),
          energyBucket: bucket,
          baseEnergyAfter: updatedWallet.baseEnergy,
          bonusEnergyAfter: updatedWallet.bonusEnergy,
        },
        reason: mutation.reason,
        sourceId: mutation.sourceId,
        sourceType: mutation.sourceType,
        status: LedgerStatus.APPROVED,
        userId: mutation.userId,
      },
    });

    return updatedWallet;
  }

  private async requireWallet(tx: WalletTx, userId: string) {
    const wallet = await tx.wallet.findUnique({ where: { userId } });

    if (!wallet) {
      throw new Error("Wallet does not exist for user.");
    }

    return wallet;
  }

  private async assertPointsAvailable(tx: WalletTx, userId: string) {
    if (!("user" in tx)) {
      return;
    }

    const user = await tx.user.findUnique({
      select: { pointsLocked: true, status: true },
      where: { id: userId },
    });

    if (!user) {
      return;
    }

    if (user.status !== "ACTIVE") {
      throw new Error("User account is not active.");
    }

    if (user.pointsLocked) {
      throw new Error("Points are locked for review.");
    }
  }

  private async assertBaseEnergyCap(tx: WalletTx, nextBaseEnergy: number) {
    const settings = await getEconomySettings(tx);

    if (nextBaseEnergy > settings.dailyEnergy) {
      throw new Error("Daily base Energy cannot exceed the daily cap.");
    }
  }
}

function isJsonObject(value: Prisma.InputJsonValue | undefined): value is Prisma.JsonObject {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export const walletService = new WalletService();

function assertPositiveInteger(amount: number) {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error("Wallet amount must be a positive integer.");
  }
}

function validateMutation(mutation: WalletMutation) {
  if (
    mutation.currencyType === CurrencyType.XP &&
    mutation.direction === LedgerDirection.DEBIT &&
    mutation.reason !== "ADMIN_ADJUSTMENT"
  ) {
    throw new Error("XP is progression-only and cannot be spent.");
  }
}

export function getTotalEnergy(wallet: Pick<Wallet, "baseEnergy" | "bonusEnergy">) {
  return wallet.baseEnergy + wallet.bonusEnergy;
}

function inferEnergyBucket(mutation: WalletMutation): EnergyBucket {
  if (mutation.direction === LedgerDirection.CREDIT && mutation.reason === "DAILY_BASE_ENERGY_REFRESH") {
    return "BASE";
  }

  return "BONUS";
}

function buildIdempotencyKey(mutation: WalletMutation) {
  if (!mutation.sourceId) {
    return null;
  }

  return [
    mutation.userId,
    mutation.currencyType,
    mutation.direction,
    mutation.reason,
    mutation.sourceType,
    mutation.sourceId,
  ].join(":");
}
