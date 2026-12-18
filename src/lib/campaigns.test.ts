import { CampaignStatus, CampaignType, CurrencyType, LedgerDirection, PrizeType } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

import { CampaignService, assertCampaignEntryRules } from "./campaigns";

function createCampaign(overrides: Partial<TestCampaign> = {}): TestCampaign {
  const now = new Date("2026-06-05T12:00:00.000Z");

  return {
    description: "Daily virtual reward Campaign.",
    endsAt: new Date(now.getTime() + 60 * 60 * 1000),
    entryCostPoints: 100,
    id: "campaign-1",
    maxEntriesPerUser: 3,
    prizeDescription: "Virtual badge.",
    prizeTitle: "Daily Champion Badge",
    prizeType: PrizeType.VIRTUAL,
    startsAt: new Date(now.getTime() - 60 * 60 * 1000),
    status: CampaignStatus.ACTIVE,
    title: "Daily Boost Campaign",
    type: CampaignType.DAILY,
    winnerUserId: null,
    ...overrides,
  };
}

function createCampaignTx({
  campaign = createCampaign(),
  entries = [],
  entrant = { campaignEntryBlocked: false, pointsLocked: false, status: "ACTIVE" },
  pointBalance = 500,
  winners = [],
}: {
  campaign?: TestCampaign;
  entries?: TestEntry[];
  entrant?: { campaignEntryBlocked: boolean; pointsLocked: boolean; status: string };
  pointBalance?: number;
  winners?: TestWinner[];
} = {}) {
  const state = {
    campaign: { ...campaign },
    entries: [...entries],
    fraudFlags: [] as Array<Record<string, unknown>>,
    pointBalance,
    winners: [...winners],
  };

  const tx = {
    campaign: {
      async findUnique({ include }: { include?: unknown }) {
        if (!include) {
          return state.campaign;
        }

        return {
          ...state.campaign,
          entries: state.entries.map((entry) => ({
            entryCount: entry.entryCount,
            userId: entry.userId,
          })),
          winners: state.winners.map((winner) => ({ id: winner.id })),
        };
      },
      async update({ data }: { data: Partial<TestCampaign> }) {
        state.campaign = { ...state.campaign, ...data };
        return state.campaign;
      },
    },
    campaignEntry: {
      async aggregate({ where }: { where: { campaignId: string; userId: string } }) {
        const total = state.entries
          .filter((entry) => entry.campaignId === where.campaignId && entry.userId === where.userId)
          .reduce((sum, entry) => sum + entry.entryCount, 0);

        return { _sum: { entryCount: total } };
      },
      async create({ data }: { data: Omit<TestEntry, "id"> }) {
        const entry = { ...data, id: `entry-${state.entries.length + 1}` };

        state.entries.push(entry);
        return entry;
      },
    },
    campaignWinner: {
      async create({ data }: { data: Omit<TestWinner, "id"> }) {
        const winner = { ...data, id: `winner-${state.winners.length + 1}` };

        state.winners.push(winner);
        return winner;
      },
    },
    fraudFlag: {
      async create({ data }: { data: Record<string, unknown> }) {
        state.fraudFlags.push(data);
        return data;
      },
    },
    user: {
      async findUnique() {
        return entrant;
      },
    },
    wallet: {
      async findUnique() {
        return { pointBalance: state.pointBalance };
      },
    },
  };

  return { state, tx };
}

describe("CampaignService", () => {
  it("spends Points only and creates an entry for Campaign participation", async () => {
    const { state, tx } = createCampaignTx();
    const walletService = {
      applyDelta: vi.fn(async () => {
        state.pointBalance -= 100;
      }),
    };
    const service = new CampaignService(walletService as never, () => 0);

    const result = await service.enterCampaign(tx as never, {
      campaignId: "campaign-1",
      now: new Date("2026-06-05T12:00:00.000Z"),
      userId: "user-1",
    });

    expect(result.entry).toMatchObject({
      campaignId: "campaign-1",
      entryCount: 1,
      pointsSpent: 100,
      userId: "user-1",
    });
    expect(walletService.applyDelta).toHaveBeenCalledWith(tx, {
      amount: 100,
      currencyType: CurrencyType.POINT,
      direction: LedgerDirection.DEBIT,
      reason: "CAMPAIGN_ENTRY",
      sourceId: "entry-1",
      sourceType: "CAMPAIGN",
      userId: "user-1",
    });
    expect(state.pointBalance).toBe(400);
  });

  it("rejects free Campaign entries", () => {
    expect(() =>
      assertCampaignEntryRules(createCampaign({ entryCostPoints: 0 })),
    ).toThrow("Campaign entries must have a Point cost.");
  });

  it("enforces max entries per user", async () => {
    const { tx } = createCampaignTx({
      entries: [
        { campaignId: "campaign-1", entryCount: 1, id: "entry-1", pointsSpent: 100, userId: "user-1" },
        { campaignId: "campaign-1", entryCount: 1, id: "entry-2", pointsSpent: 100, userId: "user-1" },
        { campaignId: "campaign-1", entryCount: 1, id: "entry-3", pointsSpent: 100, userId: "user-1" },
      ],
    });
    const service = new CampaignService({ applyDelta: vi.fn() } as never, () => 0);

    await expect(
      service.enterCampaign(tx as never, {
        campaignId: "campaign-1",
        now: new Date("2026-06-05T12:00:00.000Z"),
        userId: "user-1",
      }),
    ).rejects.toThrow("Campaign entry limit reached.");
  });

  it("rejects Campaign entries for locked users", async () => {
    const { state, tx } = createCampaignTx({
      entrant: { campaignEntryBlocked: false, pointsLocked: false, status: "LOCKED" },
    });
    const service = new CampaignService({ applyDelta: vi.fn() } as never, () => 0);

    await expect(
      service.enterCampaign(tx as never, {
        campaignId: "campaign-1",
        now: new Date("2026-06-05T12:00:00.000Z"),
        userId: "user-1",
      }),
    ).rejects.toThrow("User account is not active.");

    expect(state.fraudFlags).toMatchObject([
      {
        type: "RESTRICTED_CAMPAIGN_ENTRY_ATTEMPT",
        userId: "user-1",
      },
    ]);
  });

  it("selects a winner from ended entries and keeps the fixed prize title", async () => {
    const { state, tx } = createCampaignTx({
      campaign: createCampaign({
        endsAt: new Date("2026-06-05T11:00:00.000Z"),
        status: CampaignStatus.ENDED,
      }),
      entries: [
        { campaignId: "campaign-1", entryCount: 1, id: "entry-1", pointsSpent: 100, userId: "user-1" },
        { campaignId: "campaign-1", entryCount: 2, id: "entry-2", pointsSpent: 200, userId: "user-2" },
      ],
    });
    const service = new CampaignService({ applyDelta: vi.fn() } as never, () => 2);

    const result = await service.selectWinner(tx as never, {
      adminUserId: "admin-1",
      campaignId: "campaign-1",
      now: new Date("2026-06-05T12:00:00.000Z"),
    });

    expect(result.winner).toMatchObject({
      campaignId: "campaign-1",
      prizeTitle: "Daily Champion Badge",
      selectedByAdminId: "admin-1",
      userId: "user-2",
    });
    expect(result.totalEntries).toBe(3);
    expect(state.campaign.status).toBe(CampaignStatus.WINNER_SELECTED);
    expect(state.campaign.winnerUserId).toBe("user-2");
  });
});

type TestCampaign = {
  description: string;
  endsAt: Date;
  entryCostPoints: number;
  id: string;
  maxEntriesPerUser: number;
  prizeDescription: string;
  prizeTitle: string;
  prizeType: PrizeType;
  startsAt: Date;
  status: CampaignStatus;
  title: string;
  type: CampaignType;
  winnerUserId: string | null;
};

type TestEntry = {
  campaignId: string;
  entryCount: number;
  id: string;
  pointsSpent: number;
  userId: string;
};

type TestWinner = {
  campaignId: string;
  id: string;
  prizeTitle: string;
  selectedAt?: Date;
  selectedByAdminId?: string | null;
  selectionSource?: string;
  userId: string;
};
