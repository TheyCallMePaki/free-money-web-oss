"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "crypto";
import {
  CampaignStatus,
  CampaignType,
  CampaignWinnerStatus,
  CurrencyType,
  FraudSeverity,
  GameStatus,
  LedgerDirection,
  MissionStatus,
  MissionType,
  Prisma,
  PrizeType,
  RewardedAdType,
  TaskStatus,
  TaskVerificationType,
  UserRole,
  UserStatus,
} from "@prisma/client";

import { logAdminAction, toAuditJson } from "@/lib/admin-audit";
import { requireAdminWithAudit } from "@/lib/admin-auth";
import { validatePhone } from "@/lib/auth";
import { campaignService } from "@/lib/campaigns";
import { areDemoToolsEnabled } from "@/lib/auth-config";
import { getEconomySettings, saveEconomyConfig } from "@/lib/economy-config";
import { prisma } from "@/lib/prisma";
import { taskService } from "@/lib/tasks";
import { WalletService } from "@/lib/wallet";

const walletService = new WalletService(prisma);

export async function selectCampaignWinnerAction(formData: FormData) {
  const user = await requireAdminUser();
  const campaignId = String(formData.get("campaignId") ?? "");
  let message = "Winner selection could not be completed.";

  try {
    await prisma.$transaction(
      async (tx) => {
        await campaignService.selectWinner(tx, {
          adminUserId: user.id,
          campaignId,
          now: new Date(),
        });
        await audit(tx, user.id, "ADMIN_PICK_WINNER", "Campaign", campaignId);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    revalidateAdminPaths();
    message = "Winner selected.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function updateEconomyConfigAction(formData: FormData) {
  const user = await requireAdminUser();
  const key = String(formData.get("key") ?? "");
  const rawValue = String(formData.get("value") ?? "");
  let message = "Economy config could not be updated.";

  try {
    await prisma.$transaction(async (tx) => {
      await saveEconomyConfig(tx, { adminUserId: user.id, key, rawValue });
      await audit(tx, user.id, "ADMIN_UPDATE_ECONOMY_CONFIG", "EconomyConfig", key, { key });
    });
    revalidateAdminPaths();
    message = "Economy config updated.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function updateAdRewardConfigAction(formData: FormData) {
  const user = await requireAdminUser();
  const adType = String(formData.get("adType") ?? "");
  let message = "Reward video config could not be updated.";

  try {
    if (!isRewardedAdType(adType)) {
      throw new Error("Reward video type is not supported.");
    }

    const data = {
      cooldownMaxSeconds: numberField(formData, "cooldownMaxSeconds"),
      cooldownMinSeconds: numberField(formData, "cooldownMinSeconds"),
      dailyLimit: numberField(formData, "dailyLimit"),
      durationSeconds: numberField(formData, "durationSeconds"),
      enabled: formData.get("enabled") === "on",
      rewardEnergyShards: numberField(formData, "rewardEnergyShards"),
      rewardPoints: numberField(formData, "rewardPoints"),
    };

    if (process.env.NODE_ENV === "production" && data.enabled) {
      throw new Error("Mock reward testing cannot be enabled in production.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.adRewardConfig.upsert({
        create: { ...data, adType },
        update: data,
        where: { adType },
      });
      await audit(tx, user.id, "ADMIN_UPDATE_ECONOMY_CONFIG", "AdRewardConfig", adType);
    });
    revalidateAdminPaths();
    message = "Reward video config updated.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function upsertEnergyPackAction(formData: FormData) {
  const user = await requireAdminUser();
  const packId = String(formData.get("packId") ?? "");
  let message = "Energy Pack could not be saved.";

  try {
    assertEnergyPackFormIsShardOnly(formData);

    const data = {
      description: requiredText(formData, "description"),
      enabled: formData.get("enabled") === "on",
      pricePlaceholder: requiredText(formData, "pricePlaceholder"),
      shardAmount: numberField(formData, "shardAmount"),
      title: requiredText(formData, "title"),
    };

    if (data.shardAmount <= 0) {
      throw new Error("Energy Pack shard amount must be positive.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.energyPack.update({ data, where: { id: packId } });
      await audit(tx, user.id, "ADMIN_UPDATE_ECONOMY_CONFIG", "EnergyPack", packId, {
        enabled: data.enabled,
        shardAmount: data.shardAmount,
      });
    });
    revalidateAdminPaths();
    message = "Energy Pack saved.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function updateUserModerationAction(formData: FormData) {
  const user = await requireAdminUser();
  const targetUserId = String(formData.get("userId") ?? "");
  const action = String(formData.get("moderationAction") ?? "");
  let message = "User moderation action could not be completed.";

  try {
    const data = moderationData(action);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({ data, where: { id: targetUserId } });
      await tx.fraudFlag.create({
        data: {
          message: `Admin action: ${action}`,
          metadata: { action },
          severity: action === "BAN" ? FraudSeverity.HIGH : FraudSeverity.MEDIUM,
          type: "ADMIN_MODERATION",
          userId: targetUserId,
        },
      });
      await audit(tx, user.id, moderationAuditAction(action), "User", targetUserId, undefined, {
        afterJson: data,
        targetUserId,
      });
    });
    revalidateAdminPaths();
    message = "User moderation action completed.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function adjustWalletAction(formData: FormData) {
  const user = await requireAdminUser();
  const targetUserId = String(formData.get("userId") ?? "");
  const walletUnit = String(formData.get("currencyType") ?? "");
  const direction = String(formData.get("direction") ?? "");
  const amount = numberField(formData, "amount");
  const note = requiredText(formData, "reason");
  let message = "Wallet adjustment could not be completed.";

  try {
    const adjustment = parseWalletAdjustmentUnit(walletUnit);

    if (!adjustment || !isLedgerDirection(direction)) {
      throw new Error("Wallet adjustment type is not supported.");
    }

    if (adjustment.currencyType === CurrencyType.XP && direction !== LedgerDirection.CREDIT) {
      throw new Error("XP adjustments can only credit XP.");
    }

    if (amount <= 0) {
      throw new Error("Wallet adjustment amount must be positive.");
    }

    await prisma.$transaction(
      async (tx) => {
        const beforeWallet = await tx.wallet.findUnique({ where: { userId: targetUserId } });
        const afterWallet = await walletService.applyDelta(tx, {
          amount,
          currencyType: adjustment.currencyType,
          direction,
          energyBucket: adjustment.energyBucket,
          metadata: toAuditJson({
            actorUserId: user.id,
            reason: note,
            sourceType: "ADMIN_ADJUSTMENT",
          }),
          reason: adjustment.reason,
          sourceId: randomUUID(),
          sourceType: "ADMIN_ADJUSTMENT",
          userId: targetUserId,
        });
        await audit(tx, user.id, walletAuditAction(adjustment.currencyType, adjustment.energyBucket, direction), "User", targetUserId, {
          amount,
          currencyType: adjustment.currencyType,
          direction,
          energyBucket: adjustment.energyBucket,
          note,
          sourceType: "ADMIN_ADJUSTMENT",
        }, {
          afterJson: afterWallet,
          beforeJson: beforeWallet,
          targetUserId,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    revalidateAdminPaths();
    message = "Wallet adjustment completed.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function runDemoToolAction(formData: FormData) {
  const user = await requireAdminUser();
  const tool = String(formData.get("tool") ?? "");
  let message = "Demo tool could not be completed.";

  try {
    assertDemoToolsEnabled();

    await prisma.$transaction(
      async (tx) => {
        const demoUser = await ensureDemoUser(tx);

        if (tool === "RESET_WALLET") {
          await resetDemoWallet(tx, demoUser.id);
        } else if (tool === "GIVE_ENERGY") {
          await applyDemoDelta(tx, demoUser.id, CurrencyType.ENERGY, LedgerDirection.CREDIT, 10, {
            energyBucket: "BONUS",
            reason: "DEMO_BONUS_ENERGY",
          });
        } else if (tool === "GIVE_COINS") {
          await applyDemoDelta(tx, demoUser.id, CurrencyType.COIN, LedgerDirection.CREDIT, 1000);
        } else if (tool === "GIVE_POINTS") {
          await applyDemoDelta(tx, demoUser.id, CurrencyType.POINT, LedgerDirection.CREDIT, 500);
        } else if (tool === "GIVE_XP") {
          await applyDemoDelta(tx, demoUser.id, CurrencyType.XP, LedgerDirection.CREDIT, 100);
        } else if (tool === "CREATE_DAILY_CAMPAIGN") {
          await createSampleCampaign(tx, CampaignType.DAILY);
        } else if (tool === "CREATE_WEEKLY_CAMPAIGN") {
          await createSampleCampaign(tx, CampaignType.WEEKLY);
        } else if (tool === "CREATE_MONTHLY_CAMPAIGN") {
          await createSampleCampaign(tx, CampaignType.MONTHLY);
        } else if (tool === "CREATE_SAMPLE_MISSIONS") {
          await createSampleMissions(tx);
        } else if (tool === "CLEAR_GAME_SESSIONS") {
          await tx.gameSession.deleteMany({ where: { userId: demoUser.id } });
        } else if (tool === "CLEAR_CAMPAIGN_ENTRIES") {
          await tx.campaignEntry.deleteMany({ where: { userId: demoUser.id } });
        } else {
          throw new Error("Demo tool is not supported.");
        }

        await audit(tx, user.id, demoToolAuditAction(tool), "User", demoUser.id, {
          sourceType: "DEMO_TOOL",
          tool,
        }, {
          targetUserId: demoUser.id,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    revalidateAdminPaths();
    message = "Demo tool completed.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirect(`/admin/demo-tools?message=${encodeURIComponent(message)}`);
}

export async function addFraudNoteAction(formData: FormData) {
  const user = await requireAdminUser();
  const targetUserId = String(formData.get("userId") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  let message = "Fraud note could not be saved.";

  try {
    if (!note) {
      throw new Error("Fraud note is required.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({ data: { fraudNote: note }, where: { id: targetUserId } });
      await tx.fraudFlag.create({
        data: {
          message: note,
          metadata: { adminUserId: user.id },
          severity: FraudSeverity.LOW,
          type: "ADMIN_NOTE",
          userId: targetUserId,
        },
      });
      await audit(tx, user.id, "ADMIN_UPDATE_FRAUD_NOTE", "User", targetUserId, { note }, { targetUserId });
    });
    revalidateAdminPaths();
    message = "Fraud note saved.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function createFraudFlagAction(formData: FormData) {
  const user = await requireAdminUser();
  const targetUserId = String(formData.get("userId") ?? "");
  const type = String(formData.get("type") ?? "MANUAL_REVIEW").trim();
  const messageText = String(formData.get("message") ?? "").trim();
  const severity = String(formData.get("severity") ?? "MEDIUM");
  let message = "Fraud flag could not be created.";

  try {
    if (!messageText) {
      throw new Error("Fraud flag message is required.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.fraudFlag.create({
        data: {
          message: messageText,
          metadata: { adminUserId: user.id },
          severity: isFraudSeverity(severity) ? severity : FraudSeverity.MEDIUM,
          type,
          userId: targetUserId,
        },
      });
      await audit(tx, user.id, "ADMIN_CREATE_FRAUD_FLAG", "User", targetUserId, { type }, { targetUserId });
    });
    revalidateAdminPaths();
    message = "Fraud flag created.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function resolveFraudFlagAction(formData: FormData) {
  const user = await requireAdminUser();
  const flagId = String(formData.get("flagId") ?? "");
  let message = "Fraud flag could not be resolved.";

  try {
    await prisma.$transaction(async (tx) => {
      await tx.fraudFlag.update({
        data: { resolved: true, resolvedAt: new Date(), resolvedByAdminId: user.id },
        where: { id: flagId },
      });
      await audit(tx, user.id, "ADMIN_RESOLVE_FRAUD_FLAG", "FraudFlag", flagId);
    });
    revalidateAdminPaths();
    message = "Fraud flag resolved.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function updateGameAction(formData: FormData) {
  const user = await requireAdminUser();
  const gameId = String(formData.get("gameId") ?? "");
  const gameSlug = String(formData.get("gameSlug") ?? "").trim();
  let message = "Game could not be updated.";

  try {
    const status = String(formData.get("status") ?? "");

    if (!isGameStatus(status)) {
      throw new Error("Game status is not supported.");
    }

    if (!gameId && !gameSlug) {
      throw new Error("Game slug is required.");
    }

    await prisma.$transaction(async (tx) => {
      const data = {
        description: requiredText(formData, "description"),
        energyCost: numberField(formData, "energyCost"),
        minLevel: numberField(formData, "minLevel"),
        status,
        title: requiredText(formData, "title"),
      };
      const game = gameId
        ? await tx.game.update({
            data,
            where: { id: gameId },
          })
        : await tx.game.upsert({
            create: { ...data, slug: gameSlug },
            update: data,
            where: { slug: gameSlug },
          });

      await audit(tx, user.id, "ADMIN_UPDATE_GAME_CONFIG", "Game", game.id, {
        slug: game.slug,
        status,
      });
    });
    revalidateAdminPaths();
    message = "Game updated.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function upsertMissionAction(formData: FormData) {
  const user = await requireAdminUser();
  const missionId = String(formData.get("missionId") ?? "");
  const type = String(formData.get("type") ?? "");
  const status = String(formData.get("status") ?? "");
  let message = "Mission could not be saved.";

  try {
    if (!isMissionType(type) || !isMissionStatus(status)) {
      throw new Error("Mission type or status is not supported.");
    }

    const data = {
      dailyCap: optionalNumberField(formData, "dailyCap"),
      description: requiredText(formData, "description"),
      rewardCoins: numberField(formData, "rewardCoins"),
      rewardEnergy: numberField(formData, "rewardEnergy"),
      rewardEnergyShards: numberField(formData, "rewardEnergyShards"),
      rewardPoints: numberField(formData, "rewardPoints"),
      rewardXp: numberField(formData, "rewardXp"),
      slug: slugField(formData, "slug"),
      status,
      targetValue: numberField(formData, "targetValue"),
      title: requiredText(formData, "title"),
      triggerType: requiredText(formData, "triggerType"),
      type,
      weeklyCap: optionalNumberField(formData, "weeklyCap"),
    };

    await prisma.$transaction(async (tx) => {
      const mission = missionId
        ? await tx.mission.update({ data, where: { id: missionId } })
        : await tx.mission.create({ data });
      await audit(tx, user.id, missionId ? "ADMIN_UPDATE_MISSION_CONFIG" : "ADMIN_CREATE_MISSION_CONFIG", "Mission", mission.id);
    });
    revalidateAdminPaths();
    message = "Mission saved.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function upsertCampaignAction(formData: FormData) {
  const user = await requireAdminUser();
  const campaignId = String(formData.get("campaignId") ?? "");
  const type = String(formData.get("type") ?? "");
  const status = String(formData.get("status") ?? "");
  const prizeType = String(formData.get("prizeType") ?? "");
  let message = "Campaign could not be saved.";

  try {
    if (!isCampaignType(type) || !isCampaignStatus(status) || !isPrizeType(prizeType)) {
      throw new Error("Campaign configuration is not supported.");
    }

    const data = {
      description: requiredText(formData, "description"),
      endsAt: dateField(formData, "endsAt"),
      entryCostPoints: numberField(formData, "entryCostPoints"),
      maxEntriesPerUser: numberField(formData, "maxEntriesPerUser"),
      prizeDescription: requiredText(formData, "prizeDescription"),
      prizeTitle: requiredText(formData, "prizeTitle"),
      prizeType,
      startsAt: dateField(formData, "startsAt"),
      status,
      title: requiredText(formData, "title"),
      type,
    };

    if (data.entryCostPoints <= 0 || data.maxEntriesPerUser <= 0) {
      throw new Error("Campaign entries must have a Point cost and positive max entries.");
    }

    await prisma.$transaction(async (tx) => {
      const campaign = campaignId
        ? await tx.campaign.update({ data, where: { id: campaignId } })
        : await tx.campaign.create({ data });
      await audit(tx, user.id, campaignId ? "ADMIN_UPDATE_CAMPAIGN" : "ADMIN_CREATE_CAMPAIGN", "Campaign", campaign.id);
    });
    revalidateAdminPaths();
    message = "Campaign saved.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function updateCampaignStatusAction(formData: FormData) {
  const user = await requireAdminUser();
  const campaignId = String(formData.get("campaignId") ?? "");
  const status = String(formData.get("status") ?? "");
  let message = "Campaign status could not be updated.";

  try {
    if (!isCampaignStatus(status)) {
      throw new Error("Campaign status is not supported.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.campaign.update({ data: { status }, where: { id: campaignId } });
      await audit(tx, user.id, "ADMIN_UPDATE_CAMPAIGN", "Campaign", campaignId, { status });
    });
    revalidateAdminPaths();
    message = "Campaign status updated.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function updateWinnerStatusAction(formData: FormData) {
  const user = await requireAdminUser();
  const winnerId = String(formData.get("winnerId") ?? "");
  const status = String(formData.get("status") ?? "");
  let message = "Reward delivery status could not be updated.";

  try {
    if (!isWinnerStatus(status)) {
      throw new Error("Reward delivery status is not supported.");
    }

    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.campaignWinner.update({
        data: {
          approvedAt: status === CampaignWinnerStatus.APPROVED ? now : undefined,
          deliveredAt: status === CampaignWinnerStatus.DELIVERED ? now : undefined,
          status,
        },
        where: { id: winnerId },
      });
      await audit(tx, user.id, winnerAuditAction(status), "CampaignWinner", winnerId, { status });
    });
    revalidateAdminPaths();
    message = "Reward delivery status updated.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function upsertTaskAction(formData: FormData) {
  const user = await requireAdminUser();
  const taskId = String(formData.get("taskId") ?? "");
  const verificationType = String(formData.get("verificationType") ?? "");
  const status = String(formData.get("status") ?? "");
  let message = "Task could not be saved.";

  try {
    if (!isTaskVerificationType(verificationType) || !isTaskStatus(status)) {
      throw new Error("Task configuration is not supported.");
    }

    const data = {
      description: requiredText(formData, "description"),
      rewardCoins: numberField(formData, "rewardCoins"),
      rewardEnergyShards: numberField(formData, "rewardEnergyShards"),
      rewardPoints: numberField(formData, "rewardPoints"),
      status,
      title: requiredText(formData, "title"),
      verificationType,
    };

    await prisma.$transaction(async (tx) => {
      const task = taskId ? await tx.task.update({ data, where: { id: taskId } }) : await tx.task.create({ data });
      await audit(tx, user.id, taskId ? "ADMIN_UPDATE_MISSION_CONFIG" : "ADMIN_CREATE_MISSION_CONFIG", "Task", task.id);
    });
    revalidateAdminPaths();
    message = "Task saved.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function reviewTaskCompletionAction(formData: FormData) {
  const user = await requireAdminUser();
  const completionId = String(formData.get("completionId") ?? "");
  const reviewAction = String(formData.get("reviewAction") ?? "");
  const note = String(formData.get("note") ?? "");
  let message = "Task review could not be completed.";

  try {
    await prisma.$transaction(
      async (tx) => {
        if (reviewAction === "APPROVE") {
          await taskService.approveCompletion(tx, { adminUserId: user.id, completionId, note });
        } else if (reviewAction === "REJECT") {
          await taskService.rejectCompletion(tx, { adminUserId: user.id, completionId, note });
        } else {
          throw new Error("Task review action is not supported.");
        }

        await audit(tx, user.id, `ADMIN_TASK_${reviewAction}`, "TaskCompletion", completionId);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    revalidateAdminPaths();
    message = "Task review completed.";
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

export async function runFraudScanAction() {
  const user = await requireAdminUser();
  let message = "Fraud scan could not be completed.";

  try {
    const created = await prisma.$transaction(async (tx) => {
      let createdCount = 0;
      const now = new Date();
      const recent = new Date(now.getTime() - 60 * 60 * 1000);

      const rapidPlayers = await tx.gameSession.groupBy({
        _count: { id: true },
        by: ["userId"],
        where: { startedAt: { gte: recent } },
      });

      for (const row of rapidPlayers.filter((item) => item._count.id >= 30)) {
        createdCount += await createOpenFraudFlag(tx, {
          message: "Many game sessions started in the last hour.",
          metadata: { countLastHour: row._count.id },
          severity: FraudSeverity.MEDIUM,
          type: "GAME_RATE_REVIEW",
          userId: row.userId,
        });
      }

      const highPointUsers = await tx.ledgerEntry.groupBy({
        _sum: { amount: true },
        by: ["userId"],
        where: {
          createdAt: { gte: recent },
          currencyType: "POINT",
          direction: "CREDIT",
        },
      });

      for (const row of highPointUsers.filter((item) => (item._sum.amount ?? 0) >= 500)) {
        createdCount += await createOpenFraudFlag(tx, {
          message: "Unusual Points earning volume detected.",
          metadata: { pointsLastHour: row._sum.amount ?? 0 },
          severity: FraudSeverity.HIGH,
          type: "POINT_EARNING_REVIEW",
          userId: row.userId,
        });
      }

      const blockedEntries = await tx.campaignEntry.findMany({
        include: { user: true },
        take: 20,
        where: {
          user: {
            OR: [{ campaignEntryBlocked: true }, { status: { not: UserStatus.ACTIVE } }],
          },
        },
      });

      for (const entry of blockedEntries) {
        createdCount += await createOpenFraudFlag(tx, {
          message: "Campaign entry exists for a user currently under restriction.",
          metadata: { campaignEntryId: entry.id },
          severity: FraudSeverity.HIGH,
          type: "RESTRICTED_CAMPAIGN_ENTRY",
          userId: entry.userId,
        });
      }

      const referralIpGroups = await tx.referral.groupBy({
        _count: { id: true },
        by: ["signupIp"],
        where: {
          createdAt: { gte: recent },
          signupIp: { not: null },
        },
      });

      for (const row of referralIpGroups.filter((item) => item.signupIp && item._count.id >= 3)) {
        const referrals = await tx.referral.findMany({
          select: { invitedUserId: true },
          take: 20,
          where: { signupIp: row.signupIp },
        });

        for (const referral of referrals) {
          createdCount += await createOpenFraudFlag(tx, {
            message: "Many referrals share the same IP signal.",
            metadata: { countLastHour: row._count.id, signupIp: row.signupIp },
            severity: FraudSeverity.MEDIUM,
            type: "REFERRAL_SHARED_IP_REVIEW",
            userId: referral.invitedUserId,
          });
        }
      }

      const referralDeviceGroups = await tx.referral.groupBy({
        _count: { id: true },
        by: ["deviceFingerprint"],
        where: {
          createdAt: { gte: recent },
          deviceFingerprint: { not: null },
        },
      });

      for (const row of referralDeviceGroups.filter((item) => item.deviceFingerprint && item._count.id >= 3)) {
        const referrals = await tx.referral.findMany({
          select: { invitedUserId: true },
          take: 20,
          where: { deviceFingerprint: row.deviceFingerprint },
        });

        for (const referral of referrals) {
          createdCount += await createOpenFraudFlag(tx, {
            message: "Many referrals share the same device signal.",
            metadata: { countLastHour: row._count.id, deviceFingerprint: row.deviceFingerprint },
            severity: FraudSeverity.MEDIUM,
            type: "REFERRAL_SHARED_DEVICE_REVIEW",
            userId: referral.invitedUserId,
          });
        }
      }

      const accountIpGroups = await tx.otpChallenge.groupBy({
        _count: { id: true },
        by: ["requestIp"],
        where: {
          createdAt: { gte: recent },
          requestIp: { not: null },
          status: "VERIFIED",
        },
      });

      for (const row of accountIpGroups.filter((item) => item.requestIp && item._count.id >= 5)) {
        const challenges = await tx.otpChallenge.findMany({
          select: { phone: true },
          take: 30,
          where: {
            createdAt: { gte: recent },
            requestIp: row.requestIp,
            status: "VERIFIED",
          },
        });
        const users = await tx.user.findMany({
          select: { id: true },
          take: 20,
          where: {
            createdAt: { gte: recent },
            phone: { in: challenges.map((challenge) => challenge.phone) },
          },
        });

        for (const createdUser of users) {
          createdCount += await createOpenFraudFlag(tx, {
            message: "Repeated account creation pattern detected from the same IP window.",
            metadata: { countLastHour: row._count.id, requestIp: row.requestIp },
            severity: FraudSeverity.MEDIUM,
            type: "ACCOUNT_CREATION_PATTERN_REVIEW",
            userId: createdUser.id,
          });
        }
      }

      const accountDeviceGroups = await tx.otpChallenge.groupBy({
        _count: { id: true },
        by: ["deviceFingerprint"],
        where: {
          createdAt: { gte: recent },
          deviceFingerprint: { not: null },
          status: "VERIFIED",
        },
      });

      for (const row of accountDeviceGroups.filter((item) => item.deviceFingerprint && item._count.id >= 5)) {
        const challenges = await tx.otpChallenge.findMany({
          select: { phone: true },
          take: 30,
          where: {
            createdAt: { gte: recent },
            deviceFingerprint: row.deviceFingerprint,
            status: "VERIFIED",
          },
        });
        const users = await tx.user.findMany({
          select: { id: true },
          take: 20,
          where: {
            createdAt: { gte: recent },
            phone: { in: challenges.map((challenge) => challenge.phone) },
          },
        });

        for (const createdUser of users) {
          createdCount += await createOpenFraudFlag(tx, {
            message: "Repeated account creation pattern detected from the same device window.",
            metadata: { countLastHour: row._count.id, deviceFingerprint: row.deviceFingerprint },
            severity: FraudSeverity.MEDIUM,
            type: "ACCOUNT_CREATION_PATTERN_REVIEW",
            userId: createdUser.id,
          });
        }
      }

      const energyShardCredits = await tx.ledgerEntry.groupBy({
        _sum: { amount: true },
        by: ["userId"],
        where: {
          createdAt: { gte: recent },
          currencyType: "ENERGY_SHARD",
          direction: "CREDIT",
          sourceType: "ENERGY_STORE",
        },
      });

      for (const row of energyShardCredits.filter((item) => (item._sum.amount ?? 0) >= 60)) {
        createdCount += await createOpenFraudFlag(tx, {
          message: "Unusual Energy Shard purchase volume detected.",
          metadata: { energyShardsLastHour: row._sum.amount ?? 0 },
          severity: FraudSeverity.MEDIUM,
          type: "ENERGY_SHARD_ABUSE_REVIEW",
          userId: row.userId,
        });
      }

      await audit(tx, user.id, "ADMIN_RUN_FRAUD_SCAN", "FraudFlag", null, { createdCount });

      return createdCount;
    });
    revalidateAdminPaths();
    message = `Fraud scan completed. ${created.toLocaleString("en-US")} flags created.`;
  } catch (error) {
    message = errorMessage(error, message);
  }

  redirectAdmin(message);
}

async function requireAdminUser() {
  return requireAdminWithAudit("ADMIN_ACTION_ACCESS", {
    logSuccess: false,
    resourceType: "admin_action",
  });
}

function assertDemoToolsEnabled() {
  if (!areDemoToolsEnabled()) {
    throw new Error("Demo tools are not enabled.");
  }
}

async function ensureDemoUser(tx: Prisma.TransactionClient) {
  const phone = validatePhone(process.env.DEMO_LOGIN_PHONE ?? "989000000002");
  const user = await tx.user.upsert({
    create: {
      displayName: "Vercel Demo Player",
      phone,
      referralCode: `DEMO${randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase()}`,
      role: UserRole.USER,
      username: "vercel_demo_player",
    },
    update: {
      displayName: "Vercel Demo Player",
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    },
    where: { phone },
  });

  await tx.wallet.upsert({
    create: { userId: user.id },
    update: {},
    where: { userId: user.id },
  });

  return user;
}

async function applyDemoDelta(
  tx: Prisma.TransactionClient,
  userId: string,
  currencyType: CurrencyType,
  direction: LedgerDirection,
  amount: number,
  options: {
    energyBucket?: "BASE" | "BONUS";
    reason?: "ADMIN_ADJUSTMENT" | "DEMO_BONUS_ENERGY";
  } = {},
) {
  return walletService.applyDelta(tx, {
    amount,
    currencyType,
    direction,
    energyBucket: options.energyBucket,
    metadata: toAuditJson({
      sourceType: "DEMO_TOOL",
    }),
    reason: options.reason ?? "ADMIN_ADJUSTMENT",
    sourceId: randomUUID(),
    sourceType: "DEMO_TOOL",
    userId,
  });
}

async function resetDemoWallet(tx: Prisma.TransactionClient, userId: string) {
  const wallet = await tx.wallet.findUnique({ where: { userId } });

  if (!wallet) {
    throw new Error("Demo wallet does not exist.");
  }

  const resetDeltas: Array<[CurrencyType, number]> = [
    [CurrencyType.ENERGY_SHARD, wallet.energyShardBalance],
    [CurrencyType.COIN, wallet.coinBalance],
    [CurrencyType.POINT, wallet.pointBalance],
    [CurrencyType.XP, wallet.xpBalance],
  ];

  if (wallet.baseEnergy > 0) {
    await applyDemoDelta(tx, userId, CurrencyType.ENERGY, LedgerDirection.DEBIT, wallet.baseEnergy, {
      energyBucket: "BASE",
    });
  }

  if (wallet.bonusEnergy > 0) {
    await applyDemoDelta(tx, userId, CurrencyType.ENERGY, LedgerDirection.DEBIT, wallet.bonusEnergy, {
      energyBucket: "BONUS",
    });
  }

  for (const [currencyType, balance] of resetDeltas) {
    if (balance > 0) {
      await applyDemoDelta(tx, userId, currencyType, LedgerDirection.DEBIT, balance);
    }
  }

  await tx.wallet.update({
    data: { extraEnergyEarnedToday: 0 },
    where: { userId },
  });
}

async function createSampleCampaign(tx: Prisma.TransactionClient, type: CampaignType) {
  const settings = await getEconomySettings(tx);
  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;
  const byType = {
    [CampaignType.DAILY]: {
      entryCostPoints: settings.dailyCampaignEntryCost,
      endsAt: new Date(now.getTime() + dayMs),
      maxEntriesPerUser: 3,
      prizeDescription: "Demo badge and profile frame for Vercel testing.",
      prizeTitle: "Demo Daily Badge",
      title: "Demo Daily Campaign",
    },
    [CampaignType.WEEKLY]: {
      entryCostPoints: settings.weeklyCampaignEntryCost,
      endsAt: new Date(now.getTime() + 7 * dayMs),
      maxEntriesPerUser: 5,
      prizeDescription: "Demo XP boost and profile frame for Vercel testing.",
      prizeTitle: "Demo Weekly XP Boost",
      title: "Demo Weekly Campaign",
    },
    [CampaignType.MONTHLY]: {
      entryCostPoints: settings.monthlyCampaignEntryCost,
      endsAt: new Date(now.getTime() + 30 * dayMs),
      maxEntriesPerUser: 10,
      prizeDescription: "Demo cosmetic bundle for Vercel testing.",
      prizeTitle: "Demo Monthly Cosmetic Bundle",
      title: "Demo Monthly Campaign",
    },
  } satisfies Record<CampaignType, {
    entryCostPoints: number;
    endsAt: Date;
    maxEntriesPerUser: number;
    prizeDescription: string;
    prizeTitle: string;
    title: string;
  }>;
  const campaign = byType[type];
  const existing = await tx.campaign.findFirst({ where: { title: campaign.title, type } });
  const data = {
    ...campaign,
    description: "Sample Campaign for production demo testing.",
    prizeType: PrizeType.VIRTUAL,
    startsAt: now,
    status: CampaignStatus.ACTIVE,
    type,
  };

  if (existing) {
    await tx.campaign.update({ data, where: { id: existing.id } });
  } else {
    await tx.campaign.create({ data });
  }
}

async function createSampleMissions(tx: Prisma.TransactionClient) {
  const missions = [
    {
      description: "Start one game session with the demo account.",
      rewardCoins: 50,
      rewardEnergy: 0,
      rewardEnergyShards: 0,
      rewardPoints: 5,
      rewardXp: 25,
      slug: "demo-play-one-game",
      targetValue: 1,
      title: "Demo: Play one game",
      triggerType: "PLAY_GAME",
      type: MissionType.DAILY,
    },
    {
      description: "Create one Campaign entry with Points.",
      rewardCoins: 0,
      rewardEnergy: 0,
      rewardEnergyShards: 1,
      rewardPoints: 10,
      rewardXp: 50,
      slug: "demo-campaign-entry",
      targetValue: 1,
      title: "Demo: Create a Campaign entry",
      triggerType: "CAMPAIGN_ENTRY",
      type: MissionType.WEEKLY,
    },
  ];

  for (const mission of missions) {
    await tx.mission.upsert({
      create: { ...mission, status: MissionStatus.ACTIVE },
      update: { ...mission, status: MissionStatus.ACTIVE },
      where: { slug: mission.slug },
    });
  }
}

async function audit(
  tx: Prisma.TransactionClient,
  adminUserId: string,
  action: string,
  targetType: string,
  targetId?: string | null,
  metadata?: Prisma.InputJsonValue,
  options: {
    afterJson?: unknown;
    beforeJson?: unknown;
    severity?: "INFO" | "WARNING" | "CRITICAL";
    targetUserId?: string | null;
  } = {},
) {
  const [actor, target] = await Promise.all([
    tx.user.findUnique({ select: { phone: true, role: true }, where: { id: adminUserId } }),
    options.targetUserId || (targetType === "User" && targetId)
      ? tx.user.findUnique({
          select: { phone: true },
          where: { id: options.targetUserId ?? String(targetId) },
        })
      : Promise.resolve(null),
  ]);

  await logAdminAction({
    action,
    actorPhone: actor?.phone,
    actorRole: actor?.role,
    actorUserId: adminUserId,
    afterJson: options.afterJson,
    beforeJson: options.beforeJson,
    metadata,
    resourceId: targetId,
    resourceType: targetType,
    severity: options.severity ?? "INFO",
    targetPhone: target?.phone,
    targetUserId: options.targetUserId ?? (targetType === "User" ? targetId : null),
    tx,
  });
}

function moderationAuditAction(action: string) {
  const actions: Record<string, string> = {
    ALLOW_CAMPAIGN_ENTRY: "ADMIN_ALLOW_CAMPAIGN_ENTRY",
    BAN: "ADMIN_BAN_USER",
    BLOCK_CAMPAIGN_ENTRY: "ADMIN_BLOCK_CAMPAIGN_ENTRY",
    HIDE_LEADERBOARD: "ADMIN_HIDE_LEADERBOARD_USER",
    LOCK: "ADMIN_LOCK_USER",
    LOCK_POINTS: "ADMIN_LOCK_USER_POINTS",
    ROLE_ADMIN: "ADMIN_UPDATE_USER_ROLE",
    ROLE_USER: "ADMIN_UPDATE_USER_ROLE",
    SHOW_LEADERBOARD: "ADMIN_SHOW_LEADERBOARD_USER",
    UNLOCK: "ADMIN_UNLOCK_USER",
    UNLOCK_POINTS: "ADMIN_UNLOCK_USER_POINTS",
  };

  return actions[action] ?? `ADMIN_USER_${action}`;
}

function walletAuditAction(
  currencyType: CurrencyType,
  energyBucket: "BASE" | "BONUS" | undefined,
  direction: LedgerDirection,
) {
  if (direction !== LedgerDirection.CREDIT) {
    return "ADMIN_WALLET_ADJUSTMENT";
  }

  if (currencyType === CurrencyType.ENERGY && energyBucket === "BASE") {
    return "ADMIN_GIVE_ENERGY";
  }

  if (currencyType === CurrencyType.ENERGY && energyBucket === "BONUS") {
    return "ADMIN_GIVE_BONUS_ENERGY";
  }

  if (currencyType === CurrencyType.POINT) {
    return "ADMIN_GIVE_POINTS";
  }

  if (currencyType === CurrencyType.COIN) {
    return "ADMIN_GIVE_COINS";
  }

  if (currencyType === CurrencyType.XP) {
    return "ADMIN_GIVE_XP";
  }

  return "ADMIN_WALLET_ADJUSTMENT";
}

function demoToolAuditAction(tool: string) {
  const actions: Record<string, string> = {
    GIVE_COINS: "ADMIN_GIVE_COINS",
    GIVE_ENERGY: "ADMIN_GIVE_BONUS_ENERGY",
    GIVE_POINTS: "ADMIN_GIVE_POINTS",
    GIVE_XP: "ADMIN_GIVE_XP",
    RESET_WALLET: "ADMIN_RESET_DEMO_WALLET",
  };

  return actions[tool] ?? `ADMIN_DEMO_TOOL_${tool}`;
}

function winnerAuditAction(status: string) {
  if (status === CampaignWinnerStatus.APPROVED) {
    return "ADMIN_APPROVE_WINNER";
  }

  if (status === CampaignWinnerStatus.DELIVERED) {
    return "ADMIN_DELIVER_REWARD";
  }

  return "ADMIN_UPDATE_WINNER_STATUS";
}

async function createOpenFraudFlag(
  tx: Prisma.TransactionClient,
  data: {
    message: string;
    metadata: Prisma.InputJsonValue;
    severity: FraudSeverity;
    type: string;
    userId: string;
  },
) {
  const existing = await tx.fraudFlag.findFirst({
    where: {
      resolved: false,
      type: data.type,
      userId: data.userId,
    },
  });

  if (existing) {
    return 0;
  }

  await tx.fraudFlag.create({ data });

  return 1;
}

function moderationData(action: string): Prisma.UserUpdateInput {
  if (action === "LOCK") {
    return { status: UserStatus.LOCKED };
  }

  if (action === "BAN") {
    return { status: UserStatus.BANNED };
  }

  if (action === "UNLOCK") {
    return { status: UserStatus.ACTIVE };
  }

  if (action === "HIDE_LEADERBOARD") {
    return { hideFromLeaderboard: true };
  }

  if (action === "SHOW_LEADERBOARD") {
    return { hideFromLeaderboard: false };
  }

  if (action === "BLOCK_CAMPAIGN_ENTRY") {
    return { campaignEntryBlocked: true };
  }

  if (action === "ALLOW_CAMPAIGN_ENTRY") {
    return { campaignEntryBlocked: false };
  }

  if (action === "LOCK_POINTS") {
    return { pointsLocked: true };
  }

  if (action === "UNLOCK_POINTS") {
    return { pointsLocked: false };
  }

  if (action === "ROLE_USER") {
    return { role: UserRole.USER };
  }

  if (action === "ROLE_ADMIN") {
    return { role: UserRole.ADMIN };
  }

  throw new Error("Moderation action is not supported.");
}

function requiredText(formData: FormData, key: string) {
  const value = String(formData.get(key) ?? "").trim();

  if (!value) {
    throw new Error(`${key} is required.`);
  }

  return value;
}

function slugField(formData: FormData, key: string) {
  const value = requiredText(formData, key).toLowerCase();

  if (!/^[a-z0-9-]+$/.test(value)) {
    throw new Error("Slug can only include lowercase letters, numbers, and hyphens.");
  }

  return value;
}

function numberField(formData: FormData, key: string) {
  const value = Number(formData.get(key) ?? 0);

  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${key} must be a non-negative whole number.`);
  }

  return value;
}

function assertEnergyPackFormIsShardOnly(formData: FormData) {
  const forbiddenFields = [
    "points",
    "pointAmount",
    "coins",
    "coinAmount",
    "campaignEntries",
    "campaignEntryAmount",
    "prizeChances",
    "campaignDiscount",
    "rewardBoxes",
  ];

  const present = forbiddenFields.filter((field) => formData.has(field));

  if (present.length) {
    throw new Error("Energy Packs can only grant Energy Shards.");
  }
}

function optionalNumberField(formData: FormData, key: string) {
  const rawValue = String(formData.get(key) ?? "").trim();

  if (!rawValue) {
    return null;
  }

  const value = Number(rawValue);

  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${key} must be a non-negative whole number.`);
  }

  return value;
}

function dateField(formData: FormData, key: string) {
  const value = new Date(String(formData.get(key) ?? ""));

  if (Number.isNaN(value.getTime())) {
    throw new Error(`${key} must be a valid date.`);
  }

  return value;
}

function isRewardedAdType(value: string): value is RewardedAdType {
  return Object.values(RewardedAdType).includes(value as RewardedAdType);
}

function isFraudSeverity(value: string): value is FraudSeverity {
  return Object.values(FraudSeverity).includes(value as FraudSeverity);
}

function isCurrencyType(value: string): value is CurrencyType {
  return Object.values(CurrencyType).includes(value as CurrencyType);
}

function isLedgerDirection(value: string): value is LedgerDirection {
  return Object.values(LedgerDirection).includes(value as LedgerDirection);
}

function parseWalletAdjustmentUnit(value: string):
  | {
    currencyType: CurrencyType;
    energyBucket?: "BASE" | "BONUS";
    reason: "ADMIN_ADJUSTMENT" | "ADMIN_BASE_ENERGY" | "ADMIN_BONUS_ENERGY";
  }
  | null {
  if (value === "BASE_ENERGY") {
    return {
      currencyType: CurrencyType.ENERGY,
      energyBucket: "BASE",
      reason: "ADMIN_BASE_ENERGY",
    };
  }

  if (value === "BONUS_ENERGY" || value === CurrencyType.ENERGY) {
    return {
      currencyType: CurrencyType.ENERGY,
      energyBucket: "BONUS",
      reason: "ADMIN_BONUS_ENERGY",
    };
  }

  if (isCurrencyType(value)) {
    return {
      currencyType: value,
      reason: "ADMIN_ADJUSTMENT",
    };
  }

  return null;
}

function isGameStatus(value: string): value is GameStatus {
  return Object.values(GameStatus).includes(value as GameStatus);
}

function isMissionType(value: string): value is MissionType {
  return Object.values(MissionType).includes(value as MissionType);
}

function isMissionStatus(value: string): value is MissionStatus {
  return Object.values(MissionStatus).includes(value as MissionStatus);
}

function isCampaignType(value: string): value is CampaignType {
  return Object.values(CampaignType).includes(value as CampaignType);
}

function isCampaignStatus(value: string): value is CampaignStatus {
  return Object.values(CampaignStatus).includes(value as CampaignStatus);
}

function isPrizeType(value: string): value is PrizeType {
  return Object.values(PrizeType).includes(value as PrizeType);
}

function isWinnerStatus(value: string): value is CampaignWinnerStatus {
  return Object.values(CampaignWinnerStatus).includes(value as CampaignWinnerStatus);
}

function isTaskStatus(value: string): value is TaskStatus {
  return Object.values(TaskStatus).includes(value as TaskStatus);
}

function isTaskVerificationType(value: string): value is TaskVerificationType {
  return Object.values(TaskVerificationType).includes(value as TaskVerificationType);
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function revalidateAdminPaths() {
  revalidatePath("/admin");
  revalidatePath("/campaigns");
  revalidatePath("/earn");
  revalidatePath("/games");
  revalidatePath("/leaderboard");
  revalidatePath("/missions");
  revalidatePath("/store/energy");
  revalidatePath("/wallet");
  revalidatePath("/winner-history");
}

function redirectAdmin(message: string) {
  redirect(`/admin?message=${encodeURIComponent(message)}`);
}
