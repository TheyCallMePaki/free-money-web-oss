import {
  CurrencyType,
  LedgerDirection,
  Prisma,
  RewardedAdEventStatus,
  RewardedAdType,
  type AdRewardConfig,
  type PrismaClient,
} from "@prisma/client";

import { getEconomySettings, type EconomySettings } from "@/lib/economy-config";
import { prisma } from "@/lib/prisma";
import { economyTimezone, getCurrentResetAt, getDailyStateDate, getNextResetAt } from "@/lib/time";
import { WalletService } from "@/lib/wallet";

type RewardVideoDb = Pick<PrismaClient, "$transaction" | "adRewardConfig" | "dailyUserState" | "rewardedAdEvent" | "task">;
type RewardVideoTx = Prisma.TransactionClient;

const walletService = new WalletService(prisma);

export const rewardVideoCards = [
  {
    adType: RewardedAdType.AD_15_SEC,
    title: "15-sec reward video",
  },
  {
    adType: RewardedAdType.AD_30_SEC,
    title: "30-sec reward video",
  },
  {
    adType: RewardedAdType.AD_60_SEC,
    title: "60-sec reward video",
  },
] as const;

export class RewardVideoService {
  constructor(private readonly db: RewardVideoDb = prisma) {}

  async getEarnState(userId: string, now = new Date()) {
    const date = getDailyStateDate(now);
    const todayStart = getCurrentResetAt(now);
    const nextResetAt = getNextResetAt(now);
    const settings = await getEconomySettings();
    const [configs, dailyState, latestCompletedEvent, tasks] = await Promise.all([
      this.db.adRewardConfig.findMany({ orderBy: { durationSeconds: "asc" } }),
      this.db.dailyUserState.findUnique({
        where: { userId_date: { date, userId } },
      }),
      this.db.rewardedAdEvent.findFirst({
        orderBy: { createdAt: "desc" },
        where: {
          status: RewardedAdEventStatus.COMPLETED,
          userId,
        },
      }),
      this.db.task.findMany({
        orderBy: { createdAt: "asc" },
        where: { status: "ACTIVE" },
      }),
    ]);

    const completedToday = await this.db.rewardedAdEvent.count({
      where: {
        createdAt: { gte: todayStart },
        status: RewardedAdEventStatus.COMPLETED,
        userId,
      },
    });

    return {
      cards: rewardVideoCards.map((card) => {
        const config = configs.find((item) => item.adType === card.adType) ?? fallbackConfig(card.adType, settings);

        return {
          ...card,
          config,
        };
      }),
      canSimulate: canSimulateRewardVideos(),
      completedToday,
      cooldownUntil:
        latestCompletedEvent?.cooldownUntil && latestCompletedEvent.cooldownUntil > now
          ? latestCompletedEvent.cooldownUntil
          : null,
      dailyLimits: {
        maxEnergyShards: settings.maxAdEnergyShardsPerDay,
        maxPoints: settings.maxAdPointsPerDay,
        maxRewardVideos: settings.maxRewardedAdsPerDay,
      },
      nextResetAt,
      tasks,
      today: {
        energyShardsEarned: dailyState?.energyShardsEarned ?? 0,
        pointsEarned: dailyState?.adPointsEarned ?? 0,
        rewardVideosCompleted: dailyState?.adsWatchedCount ?? 0,
      },
      timezone: economyTimezone,
    };
  }

  async completeMockRewardVideo(userId: string, adType: RewardedAdType, now = new Date()) {
    if (!canSimulateRewardVideos()) {
      throw new Error("Reward video simulation is disabled.");
    }

    return this.db.$transaction(
      async (tx) => {
        const config = await tx.adRewardConfig.findUnique({ where: { adType } });
        const settings = await getEconomySettings(tx);
        const rewardConfig = config ?? fallbackConfig(adType, settings);

        validateRewardConfig(rewardConfig);

        if (!rewardConfig.enabled) {
          throw new Error("Reward video coming soon.");
        }

        const latestCompletedEvent = await tx.rewardedAdEvent.findFirst({
          orderBy: { createdAt: "desc" },
          where: {
            status: RewardedAdEventStatus.COMPLETED,
            userId,
          },
        });

        if (latestCompletedEvent?.cooldownUntil && latestCompletedEvent.cooldownUntil > now) {
          await createRejectedEvent(tx, userId, rewardConfig, latestCompletedEvent.cooldownUntil);
          throw new Error("Reward video cooldown is still active.");
        }

        const date = getDailyStateDate(now);
        const todayStart = getCurrentResetAt(now);
        const dailyState = await tx.dailyUserState.upsert({
          create: {
            date,
            userId,
          },
          update: {},
          where: { userId_date: { date, userId } },
        });

        const [completedToday, completedByTypeToday] = await Promise.all([
          tx.rewardedAdEvent.count({
            where: {
              createdAt: { gte: todayStart },
              status: RewardedAdEventStatus.COMPLETED,
              userId,
            },
          }),
          tx.rewardedAdEvent.count({
            where: {
              adType,
              createdAt: { gte: todayStart },
              status: RewardedAdEventStatus.COMPLETED,
              userId,
            },
          }),
        ]);

        const limitError = getDailyLimitError({
          completedByTypeToday,
          completedToday,
          config: rewardConfig,
          dailyState,
          limits: {
            maxEnergyShards: settings.maxAdEnergyShardsPerDay,
            maxPoints: settings.maxAdPointsPerDay,
            maxRewardVideos: settings.maxRewardedAdsPerDay,
          },
        });

        if (limitError) {
          await createRejectedEvent(tx, userId, rewardConfig, now);
          throw new Error(limitError);
        }

        const cooldownUntil = new Date(now.getTime() + randomCooldownMs(rewardConfig));
        const event = await tx.rewardedAdEvent.create({
          data: {
            adType,
            cooldownUntil,
            energyShardsRewarded: rewardConfig.rewardEnergyShards,
            pointsRewarded: rewardConfig.rewardPoints,
            status: RewardedAdEventStatus.COMPLETED,
            userId,
          },
        });

        if (rewardConfig.rewardPoints > 0) {
          await walletService.applyDelta(tx, {
            amount: rewardConfig.rewardPoints,
            currencyType: CurrencyType.POINT,
            direction: LedgerDirection.CREDIT,
            reason: "REWARD_VIDEO_REWARD",
            sourceId: event.id,
            sourceType: "REWARD_VIDEO",
            userId,
          });
        }

        if (rewardConfig.rewardEnergyShards > 0) {
          await walletService.applyDelta(tx, {
            amount: rewardConfig.rewardEnergyShards,
            currencyType: CurrencyType.ENERGY_SHARD,
            direction: LedgerDirection.CREDIT,
            reason: "REWARD_VIDEO_REWARD",
            sourceId: event.id,
            sourceType: "REWARD_VIDEO",
            userId,
          });
        }

        await tx.dailyUserState.update({
          data: {
            adPointsEarned: { increment: rewardConfig.rewardPoints },
            adsWatchedCount: { increment: 1 },
            energyShardsEarned: { increment: rewardConfig.rewardEnergyShards },
          },
          where: { userId_date: { date, userId } },
        });

        return event;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}

export const rewardVideoService = new RewardVideoService();

export function canSimulateRewardVideos() {
  return process.env.NODE_ENV !== "production" && process.env.ENABLE_MOCK_REWARD_VIDEOS !== "false";
}

export function getDailyLimitError({
  completedByTypeToday,
  completedToday,
  config,
  dailyState,
  limits,
}: {
  completedByTypeToday: number;
  completedToday: number;
  config: AdRewardConfig;
  dailyState: { adPointsEarned: number; adsWatchedCount: number; energyShardsEarned: number };
  limits?: { maxEnergyShards: number; maxPoints: number; maxRewardVideos: number };
}) {
  const resolvedLimits = limits ?? {
    maxEnergyShards: 30,
    maxPoints: 200,
    maxRewardVideos: 40,
  };

  if (completedToday >= resolvedLimits.maxRewardVideos || dailyState.adsWatchedCount >= resolvedLimits.maxRewardVideos) {
    return "Daily reward video limit reached.";
  }

  if (completedByTypeToday >= config.dailyLimit) {
    return "Daily limit reached for this reward video.";
  }

  if (dailyState.adPointsEarned + config.rewardPoints > resolvedLimits.maxPoints) {
    return "Daily reward video Points limit reached.";
  }

  if (dailyState.energyShardsEarned + config.rewardEnergyShards > resolvedLimits.maxEnergyShards) {
    return "Daily Energy Shard reward limit reached.";
  }

  return null;
}

async function createRejectedEvent(
  tx: RewardVideoTx,
  userId: string,
  config: AdRewardConfig,
  cooldownUntil: Date,
) {
  return tx.rewardedAdEvent.create({
    data: {
      adType: config.adType,
      cooldownUntil,
      energyShardsRewarded: 0,
      pointsRewarded: 0,
      status: RewardedAdEventStatus.REJECTED,
      userId,
    },
  });
}

function validateRewardConfig(config: AdRewardConfig) {
  if (config.rewardPoints < 0 || config.rewardEnergyShards < 0) {
    throw new Error("Reward video config cannot contain negative rewards.");
  }

  if (config.cooldownMinSeconds < 0 || config.cooldownMaxSeconds < config.cooldownMinSeconds) {
    throw new Error("Reward video cooldown config is invalid.");
  }

  if (config.dailyLimit <= 0) {
    throw new Error("Reward video daily limit config is invalid.");
  }
}

function randomCooldownMs(config: AdRewardConfig) {
  const min = config.cooldownMinSeconds;
  const max = config.cooldownMaxSeconds;
  const seconds = Math.floor(Math.random() * (max - min + 1)) + min;

  return seconds * 1000;
}

function fallbackConfig(adType: RewardedAdType, settings: EconomySettings): AdRewardConfig {
  const base = {
    cooldownMaxSeconds: settings.adCooldownMaxSeconds,
    cooldownMinSeconds: settings.adCooldownMinSeconds,
    createdAt: new Date(0),
    dailyLimit: settings.maxRewardedAdsPerDay,
    enabled: false,
    id: `fallback-${adType}`,
    updatedAt: new Date(0),
  };

  if (adType === RewardedAdType.AD_15_SEC) {
    return {
      ...base,
      adType,
      durationSeconds: 15,
      rewardEnergyShards: 0,
      rewardPoints: settings.ad15SecondRewardPoints,
    };
  }

  if (adType === RewardedAdType.AD_30_SEC) {
    return {
      ...base,
      adType,
      durationSeconds: 30,
      rewardEnergyShards: settings.ad30SecondRewardEnergyShards,
      rewardPoints: settings.ad30SecondRewardPoints,
    };
  }

  return {
    ...base,
    adType,
    durationSeconds: 60,
    rewardEnergyShards: settings.ad60SecondRewardEnergyShards,
    rewardPoints: settings.ad60SecondRewardPoints,
  };
}
