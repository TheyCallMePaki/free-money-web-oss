import {
  CampaignType,
  ChestType,
  CurrencyType,
  FraudSeverity,
  LedgerDirection,
  LedgerStatus,
  MissionStatus,
  MissionType,
  Prisma,
  ReferralStatus,
  type Mission,
  type PrismaClient,
} from "@prisma/client";
import { createHash } from "crypto";

import { defaultChestRewards, defaultStreakRewards, getEconomySettings } from "@/lib/economy-config";
import { getLevelName, getNextLevelProgress, levelMilestones } from "@/lib/levels";
import { prisma } from "@/lib/prisma";
import {
  getDailyStateDate,
  getDailyStateKey,
  getPreviousDailyStateKey,
  getWeekEndDate,
  getWeeklyPeriodKey,
  getWeekStartDate,
} from "@/lib/time";
import { getTotalEnergy, WalletService } from "@/lib/wallet";

type RetentionDb = Pick<PrismaClient, "$transaction">;
type RetentionTx = Prisma.TransactionClient;

type MissionTrigger =
  | "LOGIN_TODAY"
  | "PLAY_GAME"
  | "COMPLETE_GAME"
  | "DIAMOND_GRID_DIAMONDS_FOUND"
  | "DIAMOND_GRID_SECURE_REWARD"
  | "ROCKET_CLIMB_ALTITUDE_500"
  | "REACTION_RUSH_PLAY"
  | "REACTION_RUSH_ACCURACY_80"
  | "QUIZ_QUESTIONS_ANSWERED"
  | "PUZZLE_GAME_PLAY"
  | "COMPLETE_DAILY_MISSION"
  | "REACH_LEVEL"
  | "ACTIVE_REFERRAL"
  | "DAILY_CAMPAIGN_ENTRY";

type RewardBundle = {
  points?: number;
  coins?: number;
  xp?: number;
  energy?: number;
  energyShards?: number;
  cosmetic?: string;
};

type MissionSummary = Mission & {
  periodKey: string;
  progressValue: number;
  progressPercent: number;
  completed: boolean;
  claimed: boolean;
  claimedAt: Date | null;
  progressId: string | null;
};

type RequestSignals = {
  deviceFingerprint?: string | null;
  ip?: string | null;
};

export type GameMissionFacts = {
  diamondsFound?: number;
  highAccuracyReactionRush?: boolean;
  puzzleGamePlayed?: boolean;
  quizQuestionsAnswered?: number;
  rocketAltitude?: number;
  securedDiamondGridReward?: boolean;
};

const walletService = new WalletService(prisma);

export const defaultMissionDefinitions = [
  {
    description: "Start three game sessions.",
    rewardPoints: 5,
    slug: "daily-play-3-games",
    targetValue: 3,
    title: "Play 3 games",
    triggerType: "PLAY_GAME",
    type: MissionType.DAILY,
  },
  {
    description: "Start seven game sessions.",
    rewardPoints: 10,
    slug: "daily-play-7-games",
    targetValue: 7,
    title: "Play 7 games",
    triggerType: "PLAY_GAME",
    type: MissionType.DAILY,
  },
  {
    description: "Find ten diamonds across Diamond Grid runs.",
    rewardPoints: 8,
    slug: "daily-diamond-grid-10-diamonds",
    targetValue: 10,
    title: "Find 10 diamonds in Diamond Grid",
    triggerType: "DIAMOND_GRID_DIAMONDS_FOUND",
    type: MissionType.DAILY,
  },
  {
    description: "Use End Run to secure a Diamond Grid reward once.",
    rewardPoints: 5,
    slug: "daily-diamond-grid-secure-once",
    targetValue: 1,
    title: "Secure Reward once in Diamond Grid",
    triggerType: "DIAMOND_GRID_SECURE_REWARD",
    type: MissionType.DAILY,
  },
  {
    description: "Reach 500 altitude in Rocket Climb.",
    rewardPoints: 5,
    slug: "daily-rocket-climb-altitude-500",
    targetValue: 1,
    title: "Reach 500 altitude in Rocket Climb",
    triggerType: "ROCKET_CLIMB_ALTITUDE_500",
    type: MissionType.DAILY,
  },
  {
    description: "Start Reaction Rush three times.",
    rewardPoints: 5,
    slug: "daily-reaction-rush-3-plays",
    targetValue: 3,
    title: "Play Reaction Rush 3 times",
    triggerType: "REACTION_RUSH_PLAY",
    type: MissionType.DAILY,
  },
  {
    description: "Finish Reaction Rush with at least 80% accuracy.",
    rewardPoints: 5,
    slug: "daily-reaction-rush-accuracy-80",
    targetValue: 1,
    title: "Score 80%+ accuracy in Reaction Rush",
    triggerType: "REACTION_RUSH_ACCURACY_80",
    type: MissionType.DAILY,
  },
  {
    description: "Answer ten quiz questions across Quiz Battle runs.",
    rewardPoints: 5,
    slug: "daily-answer-10-quiz-questions",
    targetValue: 10,
    title: "Answer 10 quiz questions",
    triggerType: "QUIZ_QUESTIONS_ANSWERED",
    type: MissionType.DAILY,
  },
  {
    description: "Play one puzzle game today.",
    rewardPoints: 3,
    slug: "daily-play-one-puzzle-game",
    targetValue: 1,
    title: "Play one puzzle game",
    triggerType: "PUZZLE_GAME_PLAY",
    type: MissionType.DAILY,
  },
  {
    description: "Start thirty game sessions this week.",
    rewardPoints: 50,
    slug: "weekly-play-30-games",
    targetValue: 30,
    title: "Play 30 games",
    triggerType: "PLAY_GAME",
    type: MissionType.WEEKLY,
  },
  {
    description: "Complete twenty daily missions this week.",
    rewardPoints: 100,
    slug: "weekly-complete-20-daily-missions",
    targetValue: 20,
    title: "Complete 20 daily missions",
    triggerType: "COMPLETE_DAILY_MISSION",
    type: MissionType.WEEKLY,
  },
  {
    description: "Reach Level 5 through XP progression.",
    rewardPoints: 75,
    slug: "weekly-reach-level-5",
    targetValue: 5,
    title: "Reach Level 5",
    triggerType: "REACH_LEVEL",
    type: MissionType.WEEKLY,
  },
  {
    description: "Reach 500 altitude in Rocket Climb ten times this week.",
    rewardPoints: 50,
    slug: "weekly-rocket-climb-high-altitude-10",
    targetValue: 10,
    title: "Reach high altitude in Rocket Climb 10 times",
    triggerType: "ROCKET_CLIMB_ALTITUDE_500",
    type: MissionType.WEEKLY,
  },
  {
    description: "Secure Diamond Grid rewards ten times this week.",
    rewardPoints: 50,
    slug: "weekly-secure-diamond-grid-10",
    targetValue: 10,
    title: "Secure Diamond Grid reward 10 times",
    triggerType: "DIAMOND_GRID_SECURE_REWARD",
    type: MissionType.WEEKLY,
  },
  {
    description: "Invite three friends who verify and play three games.",
    rewardPoints: 15,
    slug: "weekly-invite-3-active-friends",
    targetValue: 3,
    title: "Invite 3 verified active friends",
    triggerType: "ACTIVE_REFERRAL",
    type: MissionType.WEEKLY,
  },
] as const;

export class RetentionService {
  constructor(
    private readonly db: RetentionDb = prisma,
    private readonly random: () => number = Math.random,
  ) {}

  recordLogin(tx: RetentionTx, userId: string, now = new Date()) {
    return this.recordLoginInTx(tx, userId, now);
  }

  async recordGameStarted(tx: RetentionTx, userId: string, gameSlug: string, now = new Date()) {
    await tx.dailyUserState.upsert({
      create: {
        date: getDailyStateDate(now),
        gamesPlayed: 1,
        userId,
      },
      update: {
        gamesPlayed: { increment: 1 },
      },
      where: {
        userId_date: {
          date: getDailyStateDate(now),
          userId,
        },
      },
    });

    await this.incrementMissionProgress(tx, userId, "PLAY_GAME", 1, now);

    if (gameSlug === "reaction-rush") {
      await this.incrementMissionProgress(tx, userId, "REACTION_RUSH_PLAY", 1, now);
    }
  }

  async recordGameCompleted(
    tx: RetentionTx,
    userId: string,
    gameSlug: string,
    score: number,
    previousLevel: number,
    currentLevel: number,
    facts: GameMissionFacts = {},
    now = new Date(),
  ) {
    await tx.dailyUserState.upsert({
      create: {
        date: getDailyStateDate(now),
        gamesCompleted: 1,
        userId,
      },
      update: {
        gamesCompleted: { increment: 1 },
      },
      where: {
        userId_date: {
          date: getDailyStateDate(now),
          userId,
        },
      },
    });

    await this.incrementMissionProgress(tx, userId, "COMPLETE_GAME", 1, now);

    if (gameSlug === "diamond-grid" && facts.diamondsFound) {
      await this.incrementMissionProgress(tx, userId, "DIAMOND_GRID_DIAMONDS_FOUND", facts.diamondsFound, now);
    }

    if (gameSlug === "diamond-grid" && facts.securedDiamondGridReward) {
      await this.incrementMissionProgress(tx, userId, "DIAMOND_GRID_SECURE_REWARD", 1, now);
    }

    if (gameSlug === "rocket-climb" && (facts.rocketAltitude ?? 0) >= 500) {
      await this.incrementMissionProgress(tx, userId, "ROCKET_CLIMB_ALTITUDE_500", 1, now);
    }

    if (gameSlug === "reaction-rush" && facts.highAccuracyReactionRush) {
      await this.incrementMissionProgress(tx, userId, "REACTION_RUSH_ACCURACY_80", 1, now);
    }

    if (gameSlug === "quiz-battle" && facts.quizQuestionsAnswered) {
      await this.incrementMissionProgress(tx, userId, "QUIZ_QUESTIONS_ANSWERED", facts.quizQuestionsAnswered, now);
    }

    if (facts.puzzleGamePlayed) {
      await this.incrementMissionProgress(tx, userId, "PUZZLE_GAME_PLAY", 1, now);
    }

    if (currentLevel >= 5) {
      await this.setMissionProgress(tx, userId, "REACH_LEVEL", currentLevel, now);
    }

    await this.grantLevelRewards(tx, userId, previousLevel, currentLevel);
    await this.rewardReferralIfActive(tx, userId, now);
  }

  async getPostGameRetentionSummary(tx: RetentionTx, userId: string, now = new Date()) {
    const [missions, progress, wallet, settings] = await Promise.all([
      tx.mission.findMany({
        orderBy: [{ type: "asc" }, { targetValue: "asc" }, { title: "asc" }],
        where: {
          status: MissionStatus.ACTIVE,
          type: { in: [MissionType.DAILY, MissionType.WEEKLY] },
        },
      }),
      tx.missionProgress.findMany({
        where: {
          periodKey: {
            in: [getDailyStateKey(now), getWeeklyPeriodKey(now)],
          },
          userId,
        },
      }),
      tx.wallet.findUniqueOrThrow({ where: { userId } }),
      getEconomySettings(tx),
    ]);
    const progressByMissionId = new Map(progress.map((item) => [item.missionId, item]));
    const missionSummaries = [
      ...summarizeMissions(missions, progressByMissionId, MissionType.DAILY, now),
      ...summarizeMissions(missions, progressByMissionId, MissionType.WEEKLY, now),
    ]
      .filter((mission) => !mission.claimed)
      .sort((a, b) => Number(b.completed) - Number(a.completed) || b.progressPercent - a.progressPercent)
      .slice(0, 4)
      .map((mission) => ({
        completed: mission.completed,
        progressPercent: Math.min(100, mission.progressPercent),
        progressValue: mission.progressValue,
        rewardPoints: mission.rewardPoints,
        targetValue: mission.targetValue,
        title: mission.title,
        type: mission.type,
      }));
    const levelProgress = getNextLevelProgress(wallet.xpBalance);

    return {
      activeMissions: missionSummaries,
      levelProgress: {
        level: levelProgress.level,
        name: levelProgress.name,
        progress: levelProgress.progress,
        xpToNextLevel: levelProgress.xpToNextLevel,
      },
      pointsNeededForDailyCampaign: Math.max(0, settings.dailyCampaignEntryCost - wallet.pointBalance),
      wallet: {
        coins: wallet.coinBalance,
        energy: getTotalEnergy(wallet),
        energyShards: wallet.energyShardBalance,
        level: wallet.level,
        points: wallet.pointBalance,
        xp: wallet.xpBalance,
      },
    };
  }

  async recordCampaignEntry(tx: RetentionTx, userId: string, campaignType: CampaignType, now = new Date()) {
    if (campaignType === CampaignType.DAILY) {
      await this.incrementMissionProgress(tx, userId, "DAILY_CAMPAIGN_ENTRY", 1, now);
    }
  }

  async createReferralForNewUser(
    tx: RetentionTx,
    invitedUserId: string,
    invitedPhone: string,
    referralCode: string | null | undefined,
    signals: RequestSignals,
    now = new Date(),
  ) {
    const code = referralCode?.trim().toUpperCase();

    if (!code) {
      return null;
    }

    const inviter = await tx.user.findUnique({ where: { referralCode: code } });

    if (!inviter || inviter.id === invitedUserId) {
      return null;
    }

    const invitedPhoneHash = hashReferralPhone(invitedPhone);
    const signalFilters = [
      signals.ip ? { signupIp: signals.ip } : undefined,
      signals.deviceFingerprint ? { deviceFingerprint: signals.deviceFingerprint } : undefined,
    ].filter(Boolean) as Prisma.ReferralWhereInput[];
    const repeatedSignal = signalFilters.length
      ? await tx.referral.findFirst({
        where: {
          inviterUserId: inviter.id,
          OR: signalFilters,
        },
      })
      : null;

    if (repeatedSignal) {
      await tx.fraudFlag.create({
        data: {
          message: "Repeated referral signal detected for the same inviter.",
          metadata: {
            deviceFingerprint: signals.deviceFingerprint,
            ip: signals.ip,
            inviterUserId: inviter.id,
            invitedUserId,
          },
          severity: FraudSeverity.MEDIUM,
          type: "REFERRAL_REPEATED_SIGNAL",
          userId: invitedUserId,
        },
      });
    }

    await tx.user.update({
      data: { referredByUserId: inviter.id },
      where: { id: invitedUserId },
    });

    return tx.referral.create({
      data: {
        deviceFingerprint: signals.deviceFingerprint,
        invitedPhoneHash,
        invitedUserId,
        inviterUserId: inviter.id,
        signupIp: signals.ip,
        status: ReferralStatus.VERIFIED,
        verifiedAt: now,
      },
    });
  }

  claimMission(userId: string, progressId: string, now = new Date()) {
    return this.db.$transaction(
      async (tx) => {
        const progress = await tx.missionProgress.findUnique({
          include: { mission: true },
          where: { id: progressId },
        });

        if (!progress || progress.userId !== userId) {
          throw new Error("Mission progress was not found.");
        }

        if (!progress.completed) {
          throw new Error("Mission is not complete yet.");
        }

        if (progress.claimed) {
          throw new Error("Mission reward has already been claimed.");
        }

        const expectedPeriodKey = getMissionPeriodKey(progress.mission.type, now);

        if (progress.mission.type !== MissionType.ONE_TIME && progress.periodKey !== expectedPeriodKey) {
          throw new Error("Mission period is no longer active.");
        }

        if (progress.mission.rewardPoints > 0) {
          await this.assertMissionPointCap(tx, userId, progress.mission, now);
        }

        const claimed = await tx.missionProgress.update({
          data: {
            claimed: true,
            claimedAt: now,
          },
          where: { id: progress.id },
        });

        await this.applyReward(
          tx,
          userId,
          missionReward(progress.mission),
          "MISSION_REWARD",
          "MISSION",
          progress.id,
        );

        if (progress.mission.type === MissionType.DAILY) {
          await tx.dailyUserState.upsert({
            create: {
              date: getDailyStateDate(now),
              missionsCompleted: 1,
              userId,
            },
            update: {
              missionsCompleted: { increment: 1 },
            },
            where: {
              userId_date: {
                date: getDailyStateDate(now),
                userId,
              },
            },
          });
        }

        return claimed;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  claimStreak(userId: string, now = new Date()) {
    return this.db.$transaction(
      async (tx) => {
        const todayKey = getDailyStateKey(now);
        const yesterdayKey = getPreviousDailyStateKey(now);
        const existing = await tx.userStreakState.findUnique({ where: { userId } });

        if (existing?.lastClaimedPeriodKey === todayKey) {
          throw new Error("Streak has already been claimed today.");
        }

        const nextDay =
          existing?.lastClaimedPeriodKey === yesterdayKey
            ? existing.currentDay >= 7
              ? 1
              : existing.currentDay + 1
            : 1;

        const streak = await tx.userStreakState.upsert({
          create: {
            currentDay: nextDay,
            lastClaimedAt: now,
            lastClaimedPeriodKey: todayKey,
            userId,
          },
          update: {
            currentDay: nextDay,
            lastClaimedAt: now,
            lastClaimedPeriodKey: todayKey,
          },
          where: { userId },
        });

        const settings = await getEconomySettings(tx);
        const streakRewards = settings.streakRewards;
        await this.recordLoginInTx(tx, userId, now);
        await this.applyReward(
          tx,
          userId,
          streakRewards[String(nextDay)] ?? defaultStreakRewards[String(nextDay)] ?? {},
          "STREAK_REWARD",
          "STREAK",
          streak.id,
        );

        return streak;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  claimChest(userId: string, chestType: ChestType, now = new Date()) {
    return this.db.$transaction(
      async (tx) => {
        const unlocks = await this.getChestUnlocks(tx, userId, now);
        const unlock = unlocks[chestType];

        if (!unlock.unlocked) {
          throw new Error("Chest is not unlocked yet.");
        }

        if (unlock.claimed) {
          throw new Error("Chest has already been claimed for this period.");
        }

        const settings = await getEconomySettings(tx);
        const reward = selectReward(settings.chestRewards[chestType] ?? defaultChestRewards[chestType], this.random());
        const claim = await tx.chestClaim.create({
          data: {
            chestType,
            periodKey: unlock.periodKey,
            rewardCoins: reward.coins ?? 0,
            rewardCosmetic: reward.cosmetic,
            rewardEnergy: reward.energy ?? 0,
            rewardEnergyShards: reward.energyShards ?? 0,
            rewardPoints: reward.points ?? 0,
            rewardXp: reward.xp ?? 0,
            userId,
          },
        });

        await this.applyReward(tx, userId, reward, "CHEST_REWARD", "CHEST", claim.id);

        return claim;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async getMissionCenter(userId: string, now = new Date()) {
    const [missions, progress, streak, wallet, referrals] = await Promise.all([
      prisma.mission.findMany({
        orderBy: [{ type: "asc" }, { targetValue: "asc" }, { title: "asc" }],
        where: { status: MissionStatus.ACTIVE },
      }),
      prisma.missionProgress.findMany({
        where: {
          userId,
          periodKey: {
            in: [getDailyStateKey(now), getWeeklyPeriodKey(now), "one-time"],
          },
        },
      }),
      prisma.userStreakState.findUnique({ where: { userId } }),
      prisma.wallet.findUniqueOrThrow({ where: { userId } }),
      prisma.referral.findMany({
        include: { invitedUser: true },
        orderBy: { createdAt: "desc" },
        take: 6,
        where: { inviterUserId: userId },
      }),
    ]);

    const chestUnlocks = await this.db.$transaction((tx) => this.getChestUnlocks(tx, userId, now));
    const progressByMissionId = new Map(progress.map((item) => [item.missionId, item]));
    const daily = summarizeMissions(missions, progressByMissionId, MissionType.DAILY, now);
    const weekly = summarizeMissions(missions, progressByMissionId, MissionType.WEEKLY, now);
    const oneTime = summarizeMissions(missions, progressByMissionId, MissionType.ONE_TIME, now);
    const levelProgress = getNextLevelProgress(wallet.xpBalance);

    return {
      chests: chestUnlocks,
      daily,
      levelProgress,
      oneTime,
      referrals,
      streak: buildStreakSummary(streak, now),
      weekly,
    };
  }

  private async recordLoginInTx(tx: RetentionTx, userId: string, now: Date) {
    await tx.dailyUserState.upsert({
      create: {
        date: getDailyStateDate(now),
        loginClaimed: true,
        userId,
      },
      update: {
        loginClaimed: true,
      },
      where: {
        userId_date: {
          date: getDailyStateDate(now),
          userId,
        },
      },
    });

    await this.setMissionProgress(tx, userId, "LOGIN_TODAY", 1, now);
  }

  private async incrementMissionProgress(
    tx: RetentionTx,
    userId: string,
    triggerType: MissionTrigger,
    amount: number,
    now: Date,
  ) {
    const missions = await tx.mission.findMany({
      where: {
        status: MissionStatus.ACTIVE,
        triggerType,
        type: { in: [MissionType.DAILY, MissionType.WEEKLY] },
      },
    });

    for (const mission of missions) {
      const periodKey = getMissionPeriodKey(mission.type, now);
      const existing = await tx.missionProgress.findUnique({
        where: {
          userId_missionId_periodKey: {
            missionId: mission.id,
            periodKey,
            userId,
          },
        },
      });

      if (existing?.completed) {
        continue;
      }

      const nextProgress = Math.min((existing?.progress ?? 0) + amount, mission.targetValue);
      const completed = nextProgress >= mission.targetValue;

      await tx.missionProgress.upsert({
        create: {
          completed,
          missionId: mission.id,
          periodKey,
          progress: nextProgress,
          userId,
        },
        update: {
          completed,
          progress: nextProgress,
        },
        where: {
          userId_missionId_periodKey: {
            missionId: mission.id,
            periodKey,
            userId,
          },
        },
      });

      if (!existing?.completed && completed && mission.type === MissionType.DAILY) {
        await this.incrementMissionProgress(tx, userId, "COMPLETE_DAILY_MISSION", 1, now);
      }
    }
  }

  private async setMissionProgress(
    tx: RetentionTx,
    userId: string,
    triggerType: MissionTrigger,
    value: number,
    now: Date,
  ) {
    const missions = await tx.mission.findMany({
      where: {
        status: MissionStatus.ACTIVE,
        triggerType,
        type: { in: [MissionType.DAILY, MissionType.WEEKLY] },
      },
    });

    for (const mission of missions) {
      const periodKey = getMissionPeriodKey(mission.type, now);
      const existing = await tx.missionProgress.findUnique({
        where: {
          userId_missionId_periodKey: {
            missionId: mission.id,
            periodKey,
            userId,
          },
        },
      });

      if (existing?.completed) {
        continue;
      }

      const nextProgress = Math.min(value, mission.targetValue);
      const completed = nextProgress >= mission.targetValue;

      await tx.missionProgress.upsert({
        create: {
          completed,
          missionId: mission.id,
          periodKey,
          progress: nextProgress,
          userId,
        },
        update: {
          completed,
          progress: nextProgress,
        },
        where: {
          userId_missionId_periodKey: {
            missionId: mission.id,
            periodKey,
            userId,
          },
        },
      });

      if (!existing?.completed && completed && mission.type === MissionType.DAILY) {
        await this.incrementMissionProgress(tx, userId, "COMPLETE_DAILY_MISSION", 1, now);
      }
    }
  }

  private async assertMissionPointCap(tx: RetentionTx, userId: string, mission: Mission, now: Date) {
    const cap =
      mission.type === MissionType.DAILY
        ? (await getEconomySettings(tx)).dailyMissionPointCap
        : mission.type === MissionType.WEEKLY
          ? (await getEconomySettings(tx)).weeklyMissionPointCap
          : Number.POSITIVE_INFINITY;

    if (!Number.isFinite(cap)) {
      return;
    }

    const createdAt =
      mission.type === MissionType.DAILY
        ? {
            gte: getDailyStateDate(now),
            lt: new Date(getDailyStateDate(now).getTime() + 24 * 60 * 60 * 1000),
          }
        : {
            gte: getWeekStartDate(now),
            lt: getWeekEndDate(now),
          };

    const aggregate = await tx.ledgerEntry.aggregate({
      _sum: { amount: true },
      where: {
        createdAt,
        currencyType: CurrencyType.POINT,
        direction: LedgerDirection.CREDIT,
        reason: "MISSION_REWARD",
        sourceType: "MISSION",
        status: LedgerStatus.APPROVED,
        userId,
      },
    });
    const alreadyGranted = aggregate._sum.amount ?? 0;

    if (alreadyGranted + mission.rewardPoints > cap) {
      throw new Error(`${mission.type === MissionType.DAILY ? "Daily" : "Weekly"} mission Point cap reached.`);
    }
  }

  private async applyReward(
    tx: RetentionTx,
    userId: string,
    reward: RewardBundle,
    reason: "MISSION_REWARD" | "STREAK_REWARD" | "CHEST_REWARD" | "REFERRAL_REWARD" | "LEVEL_REWARD",
    sourceType: "MISSION" | "STREAK" | "CHEST" | "REFERRAL" | "LEVEL",
    sourceId: string,
  ) {
    if (reward.points) {
      await walletService.applyDelta(tx, {
        amount: reward.points,
        currencyType: CurrencyType.POINT,
        direction: LedgerDirection.CREDIT,
        reason,
        sourceId,
        sourceType,
        userId,
      });
    }

    if (reward.coins) {
      await walletService.applyDelta(tx, {
        amount: reward.coins,
        currencyType: CurrencyType.COIN,
        direction: LedgerDirection.CREDIT,
        reason,
        sourceId,
        sourceType,
        userId,
      });
    }

    if (reward.energy) {
      await walletService.applyDelta(tx, {
        amount: reward.energy,
        currencyType: CurrencyType.ENERGY,
        direction: LedgerDirection.CREDIT,
        reason,
        sourceId,
        sourceType,
        userId,
      });
    }

    if (reward.energyShards) {
      await walletService.applyDelta(tx, {
        amount: reward.energyShards,
        currencyType: CurrencyType.ENERGY_SHARD,
        direction: LedgerDirection.CREDIT,
        reason,
        sourceId,
        sourceType,
        userId,
      });
    }

    if (reward.xp) {
      const walletBefore = await tx.wallet.findUniqueOrThrow({ where: { userId } });
      const updatedWallet = await walletService.applyDelta(tx, {
        amount: reward.xp,
        currencyType: CurrencyType.XP,
        direction: LedgerDirection.CREDIT,
        reason,
        sourceId,
        sourceType,
        userId,
      });

      await this.grantLevelRewards(tx, userId, walletBefore.level, updatedWallet.level);
    }
  }

  private async grantLevelRewards(tx: RetentionTx, userId: string, previousLevel: number, currentLevel: number) {
    const unlocked = levelMilestones.filter(
      (milestone) => milestone.level > Math.max(previousLevel, 1) && milestone.level <= currentLevel,
    );

    for (const reward of unlocked) {
      const existing = await tx.levelRewardClaim.findUnique({
        where: {
          userId_level: {
            level: reward.level,
            userId,
          },
        },
      });

      if (existing) {
        continue;
      }

      const claim = await tx.levelRewardClaim.create({
        data: {
          level: reward.level,
          levelName: reward.name,
          rewardBadge: reward.rewardBadge,
          rewardCoins: reward.rewardCoins,
          rewardPoints: reward.rewardPoints,
          rewardProfileFrame: reward.rewardProfileFrame,
          rewardTitle: reward.rewardTitle,
          userId,
        },
      });

      await this.applyReward(
        tx,
        userId,
        { coins: reward.rewardCoins, points: reward.rewardPoints },
        "LEVEL_REWARD",
        "LEVEL",
        claim.id,
      );
    }
  }

  private async rewardReferralIfActive(tx: RetentionTx, invitedUserId: string, now: Date) {
    const referral = await tx.referral.findUnique({
      where: { invitedUserId },
    });

    if (!referral || referral.status !== ReferralStatus.VERIFIED) {
      return;
    }

    const completedGames = await tx.gameSession.count({
      where: {
        status: "COMPLETED",
        userId: invitedUserId,
      },
    });

    if (completedGames < 3) {
      return;
    }

    const settings = await getEconomySettings(tx);
    const activeReferral = await tx.referral.update({
      data: {
        activeAt: now,
        rewardPoints: settings.referralRewardPoints,
        rewardedAt: now,
        status: ReferralStatus.REWARDED,
      },
      where: { id: referral.id },
    });

    await this.applyReward(
      tx,
      activeReferral.inviterUserId,
      { points: settings.referralRewardPoints },
      "REFERRAL_REWARD",
      "REFERRAL",
      activeReferral.id,
    );
    await this.incrementMissionProgress(tx, activeReferral.inviterUserId, "ACTIVE_REFERRAL", 1, now);
  }

  private async getChestUnlocks(tx: RetentionTx, userId: string, now: Date) {
    const dailyPeriodKey = getDailyStateKey(now);
    const weeklyPeriodKey = getWeeklyPeriodKey(now);
    const dailyState = await tx.dailyUserState.findUnique({
      where: {
        userId_date: {
          date: getDailyStateDate(now),
          userId,
        },
      },
    });
    const dailyMissions = await tx.mission.findMany({
      where: {
        status: MissionStatus.ACTIVE,
        type: MissionType.DAILY,
      },
    });
    const completedDailyMissions = await tx.missionProgress.count({
      where: {
        completed: true,
        mission: { type: MissionType.DAILY },
        periodKey: dailyPeriodKey,
        userId,
      },
    });
    const activeDays = await tx.dailyUserState.count({
      where: {
        date: {
          gte: getWeekStartDate(now),
          lt: getWeekEndDate(now),
        },
        OR: [{ gamesPlayed: { gt: 0 } }, { gamesCompleted: { gt: 0 } }, { loginClaimed: true }],
        userId,
      },
    });
    const claims = await tx.chestClaim.findMany({
      where: {
        userId,
        OR: [
          { chestType: { in: [ChestType.DAILY, ChestType.MISSION] }, periodKey: dailyPeriodKey },
          { chestType: ChestType.WEEKLY, periodKey: weeklyPeriodKey },
        ],
      },
    });
    const claimed = new Set(claims.map((claim) => `${claim.chestType}:${claim.periodKey}`));

    return {
      [ChestType.DAILY]: {
        claimed: claimed.has(`${ChestType.DAILY}:${dailyPeriodKey}`),
        current: dailyState?.gamesPlayed ?? 0,
        label: "Daily Chest",
        periodKey: dailyPeriodKey,
        target: 5,
        unlocked: (dailyState?.gamesPlayed ?? 0) >= 5,
      },
      [ChestType.MISSION]: {
        claimed: claimed.has(`${ChestType.MISSION}:${dailyPeriodKey}`),
        current: completedDailyMissions,
        label: "Mission Chest",
        periodKey: dailyPeriodKey,
        target: dailyMissions.length,
        unlocked: dailyMissions.length > 0 && completedDailyMissions >= dailyMissions.length,
      },
      [ChestType.WEEKLY]: {
        claimed: claimed.has(`${ChestType.WEEKLY}:${weeklyPeriodKey}`),
        current: activeDays,
        label: "Weekly Chest",
        periodKey: weeklyPeriodKey,
        target: 5,
        unlocked: activeDays >= 5,
      },
    };
  }
}

export const retentionService = new RetentionService();

export function getMissionPeriodKey(type: MissionType, now = new Date()) {
  if (type === MissionType.DAILY) {
    return getDailyStateKey(now);
  }

  if (type === MissionType.WEEKLY) {
    return getWeeklyPeriodKey(now);
  }

  return "one-time";
}

export function hashReferralPhone(phone: string) {
  return createHash("sha256")
    .update(`${phone}:${process.env.AUTH_SECRET ?? "reward-arena-dev-secret"}`)
    .digest("hex");
}

function missionReward(mission: Mission): RewardBundle {
  return {
    coins: mission.rewardCoins,
    energy: mission.rewardEnergy,
    energyShards: mission.rewardEnergyShards,
    points: mission.rewardPoints,
    xp: mission.rewardXp,
  };
}

function summarizeMissions(
  missions: Mission[],
  progressByMissionId: Map<string, { claimed: boolean; claimedAt: Date | null; completed: boolean; id: string; progress: number }>,
  type: MissionType,
  now: Date,
): MissionSummary[] {
  return missions
    .filter((mission) => mission.type === type)
    .map((mission) => {
      const progress = progressByMissionId.get(mission.id);
      const progressValue = progress?.progress ?? 0;

      return {
        ...mission,
        claimed: progress?.claimed ?? false,
        claimedAt: progress?.claimedAt ?? null,
        completed: progress?.completed ?? false,
        periodKey: getMissionPeriodKey(mission.type, now),
        progressId: progress?.id ?? null,
        progressPercent: mission.targetValue > 0 ? (progressValue / mission.targetValue) * 100 : 0,
        progressValue,
      };
    });
}

function buildStreakSummary(
  streak: { currentDay: number; lastClaimedPeriodKey: string | null } | null,
  now: Date,
) {
  const todayKey = getDailyStateKey(now);
  const yesterdayKey = getPreviousDailyStateKey(now);
  const canClaim = streak?.lastClaimedPeriodKey !== todayKey;
  const nextDay =
    streak?.lastClaimedPeriodKey === yesterdayKey
      ? streak.currentDay >= 7
        ? 1
        : streak.currentDay + 1
      : 1;
  const displayDay =
    streak?.lastClaimedPeriodKey === todayKey || streak?.lastClaimedPeriodKey === yesterdayKey
      ? streak.currentDay
      : 0;

  return {
    canClaim,
    currentDay: displayDay,
    nextDay,
    nextReward: defaultStreakRewards[String(nextDay)] ?? {},
    progressPercent: (displayDay / 7) * 100,
  };
}

function selectReward(rewards: RewardBundle[], randomValue: number) {
  const index = Math.min(rewards.length - 1, Math.floor(randomValue * rewards.length));

  return rewards[index];
}

export function formatReward(reward: RewardBundle) {
  const parts = [
    reward.points ? `${reward.points} Points` : null,
    reward.coins ? `${reward.coins} Coins` : null,
    reward.xp ? `${reward.xp} XP` : null,
    reward.energy ? `${reward.energy} Energy` : null,
    reward.energyShards ? `${reward.energyShards} Energy Shards` : null,
    reward.cosmetic ?? null,
  ].filter(Boolean);

  return parts.join(" + ") || "Reward";
}

export function missionRewardLabel(mission: Pick<Mission, "rewardPoints" | "rewardCoins" | "rewardXp" | "rewardEnergy" | "rewardEnergyShards">) {
  return formatReward({
    coins: mission.rewardCoins,
    energy: mission.rewardEnergy,
    energyShards: mission.rewardEnergyShards,
    points: mission.rewardPoints,
    xp: mission.rewardXp,
  });
}

export function levelNameForWalletLevel(level: number) {
  return getLevelName(level);
}
