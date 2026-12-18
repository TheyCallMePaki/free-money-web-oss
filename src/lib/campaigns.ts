import {
  CampaignStatus,
  CampaignType,
  CurrencyType,
  FraudSeverity,
  LedgerDirection,
  Prisma,
  UserRole,
  UserStatus,
  type Campaign,
} from "@prisma/client";
import { randomInt as cryptoRandomInt } from "crypto";

import { economyDefaults } from "@/lib/economy";
import { prisma } from "@/lib/prisma";
import { WalletService } from "@/lib/wallet";

type CampaignTx = Prisma.TransactionClient;

export const campaignRules = {
  [CampaignType.DAILY]: {
    entryCostPoints: economyDefaults.dailyCampaignEntryCost,
    maxEntriesPerUser: 3,
    suggestedPrizes: [
      "Daily Champion badge",
      "24-hour profile frame",
      "Coins pack",
      "XP boost",
      "extra Energy tomorrow",
      "24-hour name color",
    ],
  },
  [CampaignType.WEEKLY]: {
    entryCostPoints: economyDefaults.weeklyCampaignEntryCost,
    maxEntriesPerUser: 5,
    suggestedPrizes: [
      "Special badge",
      "7-day profile frame",
      "7-day XP boost",
      "7-day Energy bonus",
      "Large Coins pack",
    ],
  },
  [CampaignType.MONTHLY]: {
    entryCostPoints: economyDefaults.monthlyCampaignEntryCost,
    maxEntriesPerUser: 10,
    suggestedPrizes: [
      "Admin-controlled virtual prize",
      "Season badge",
      "Cosmetic bundle",
      "Premium title",
    ],
  },
} as const;

export class CampaignService {
  constructor(
    private readonly walletService = new WalletService(prisma),
    private readonly randomInt: (max: number) => number = cryptoRandomInt,
  ) {}

  async enterCampaign(
    tx: CampaignTx,
    input: {
      campaignId: string;
      now?: Date;
      userId: string;
    },
  ) {
    const now = input.now ?? new Date();
    const campaign = await tx.campaign.findUnique({ where: { id: input.campaignId } });

    if (!campaign) {
      throw new Error("Campaign was not found.");
    }

    assertCampaignEntryRules(campaign);

    if (campaign.status !== CampaignStatus.ACTIVE) {
      throw new Error("Campaign is not active.");
    }

    if (campaign.startsAt > now || campaign.endsAt <= now) {
      throw new Error("Campaign period is not active.");
    }

    const currentEntryCount = await getUserEntryCount(tx, campaign.id, input.userId);

    if (currentEntryCount >= campaign.maxEntriesPerUser) {
      throw new Error("Campaign entry limit reached.");
    }

    const entrant = "user" in tx
      ? await tx.user.findUnique({
          select: { campaignEntryBlocked: true, pointsLocked: true, role: true, status: true },
          where: { id: input.userId },
        })
      : null;

    if (entrant?.role === UserRole.ADMIN) {
      throw new Error("Admin test accounts cannot create real Campaign entries.");
    }

    if (entrant && entrant.status !== "ACTIVE") {
      await createCampaignAttemptFlag(tx, input.userId, "Campaign entry attempted from an inactive account.", {
        campaignId: campaign.id,
        status: entrant.status,
      });
      throw new Error("User account is not active.");
    }

    if (entrant?.campaignEntryBlocked) {
      await createCampaignAttemptFlag(tx, input.userId, "Campaign entry attempted while entries are blocked.", {
        campaignId: campaign.id,
      });
      throw new Error("Campaign entries are blocked for review.");
    }

    if (entrant?.pointsLocked) {
      await createCampaignAttemptFlag(tx, input.userId, "Campaign entry attempted while Points are locked.", {
        campaignId: campaign.id,
      });
      throw new Error("Points are locked for review.");
    }

    const wallet = await tx.wallet.findUnique({
      select: { pointBalance: true },
      where: { userId: input.userId },
    });

    if (!wallet || wallet.pointBalance < campaign.entryCostPoints) {
      throw new Error("Not enough Points. Build more through Missions, reward tasks, or referrals.");
    }

    const entry = await tx.campaignEntry.create({
      data: {
        campaignId: campaign.id,
        entryCount: 1,
        pointsSpent: campaign.entryCostPoints,
        userId: input.userId,
      },
    });

    await this.walletService.applyDelta(tx, {
      amount: campaign.entryCostPoints,
      currencyType: CurrencyType.POINT,
      direction: LedgerDirection.DEBIT,
      reason: "CAMPAIGN_ENTRY",
      sourceId: entry.id,
      sourceType: "CAMPAIGN",
      userId: input.userId,
    });

    return {
      campaign,
      entry,
      userEntryCountAfter: currentEntryCount + 1,
    };
  }

  async selectWinner(
    tx: CampaignTx,
    input: {
      adminUserId: string;
      campaignId: string;
      now?: Date;
    },
  ) {
    const now = input.now ?? new Date();
    const campaign = await tx.campaign.findUnique({
      include: {
        entries: {
          select: {
            entryCount: true,
            userId: true,
          },
          where: {
            user: {
              campaignEntryBlocked: false,
              role: UserRole.USER,
              status: UserStatus.ACTIVE,
            },
          },
        },
        winners: {
          select: { id: true },
        },
      },
      where: { id: input.campaignId },
    });

    if (!campaign) {
      throw new Error("Campaign was not found.");
    }

    if (campaign.endsAt > now) {
      throw new Error("Campaign has not ended yet.");
    }

    if (campaign.status === CampaignStatus.DRAFT || campaign.status === CampaignStatus.ARCHIVED) {
      throw new Error("Campaign is not ready for winner selection.");
    }

    if (campaign.status === CampaignStatus.WINNER_SELECTED || campaign.winnerUserId || campaign.winners.length > 0) {
      throw new Error("Campaign winner has already been selected.");
    }

    const totalEntries = campaign.entries.reduce((sum, entry) => sum + entry.entryCount, 0);

    if (totalEntries <= 0) {
      throw new Error("Campaign has no entries.");
    }

    const selectedUserId = pickWinnerUserId(campaign.entries, this.randomInt(totalEntries));

    const winner = await tx.campaignWinner.create({
      data: {
        campaignId: campaign.id,
        prizeTitle: campaign.prizeTitle,
        selectedAt: now,
        selectedByAdminId: input.adminUserId,
        selectionSource: "ADMIN_RANDOM",
        userId: selectedUserId,
      },
    });

    await tx.campaign.update({
      data: {
        status: CampaignStatus.WINNER_SELECTED,
        winnerUserId: selectedUserId,
      },
      where: { id: campaign.id },
    });

    return {
      campaign,
      totalEntries,
      winner,
    };
  }
}

export const campaignService = new CampaignService();

export function assertCampaignEntryRules(campaign: Pick<Campaign, "entryCostPoints" | "maxEntriesPerUser" | "type">) {
  if (campaign.entryCostPoints <= 0) {
    throw new Error("Campaign entries must have a Point cost.");
  }

  if (campaign.maxEntriesPerUser <= 0) {
    throw new Error(`${formatCampaignType(campaign.type)} Campaign entry limit is not configured correctly.`);
  }
}

export function formatCampaignType(type: CampaignType | string) {
  const value = String(type).toLowerCase();

  return value[0].toUpperCase() + value.slice(1);
}

async function getUserEntryCount(tx: CampaignTx, campaignId: string, userId: string) {
  const existingEntries = await tx.campaignEntry.aggregate({
    _sum: { entryCount: true },
    where: {
      campaignId,
      userId,
    },
  });

  return existingEntries._sum.entryCount ?? 0;
}

async function createCampaignAttemptFlag(
  tx: CampaignTx,
  userId: string,
  message: string,
  metadata: Prisma.InputJsonValue,
) {
  if (!("fraudFlag" in tx)) {
    return null;
  }

  return tx.fraudFlag.create({
    data: {
      message,
      metadata,
      severity: FraudSeverity.HIGH,
      type: "RESTRICTED_CAMPAIGN_ENTRY_ATTEMPT",
      userId,
    },
  });
}

function pickWinnerUserId(entries: Array<{ entryCount: number; userId: string }>, target: number) {
  let cursor = 0;

  for (const entry of entries) {
    cursor += entry.entryCount;

    if (target < cursor) {
      return entry.userId;
    }
  }

  throw new Error("Campaign winner could not be selected.");
}
