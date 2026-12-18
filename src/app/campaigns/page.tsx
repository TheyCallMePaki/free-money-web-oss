import Link from "next/link";
import { CampaignStatus, CampaignType } from "@prisma/client";
import { Gift, Hexagon, ShieldCheck, Trophy } from "lucide-react";

import { CampaignEntryForm } from "@/components/campaigns/CampaignEntryForm";
import { Badge, Button, Card, Countdown, EmptyState, PageHeader, SectionHeader, Tabs } from "@/components/ui";
import { requireCurrentUser } from "@/lib/auth";
import { formatCampaignType } from "@/lib/campaigns";
import { prisma } from "@/lib/prisma";

type CampaignsPageProps = {
  searchParams?: Promise<{
    message?: string;
    tab?: string;
  }>;
};

const campaignTabs = [
  { label: "Daily", value: "daily" },
  { label: "Weekly", value: "weekly" },
  { label: "Monthly", value: "monthly" },
  { label: "Ended", value: "ended" },
] as const;

type CampaignTab = (typeof campaignTabs)[number]["value"];

export default async function CampaignsPage({ searchParams }: CampaignsPageProps) {
  const user = await requireCurrentUser();
  const params = (await searchParams) ?? {};
  const activeTab = getActiveTab(params.tab);
  const now = new Date();
  const campaigns = await prisma.campaign.findMany({
    orderBy: activeTab === "ended" ? { endsAt: "desc" } : { endsAt: "asc" },
    where: getCampaignWhere(activeTab, now),
  });
  const campaignIds = campaigns.map((campaign) => campaign.id);
  const [userEntryCounts, totalEntryCounts] = campaignIds.length
    ? await Promise.all([
        prisma.campaignEntry.groupBy({
          _sum: { entryCount: true },
          by: ["campaignId"],
          where: { campaignId: { in: campaignIds }, userId: user.id },
        }),
        prisma.campaignEntry.groupBy({
          _sum: { entryCount: true },
          by: ["campaignId"],
          where: { campaignId: { in: campaignIds } },
        }),
      ])
    : [[], []];
  const userEntriesByCampaign = new Map(
    userEntryCounts.map((entry) => [entry.campaignId, entry._sum.entryCount ?? 0]),
  );
  const totalEntriesByCampaign = new Map(
    totalEntryCounts.map((entry) => [entry.campaignId, entry._sum.entryCount ?? 0]),
  );
  const userPoints = user.wallet?.pointBalance ?? 0;

  return (
    <div className="space-y-8">
      <PageHeader
        actions={
          <Link href="/winner-history">
            <Button variant="secondary">
              <Trophy className="size-4" />
              Winner History
            </Button>
          </Link>
        }
        description="Spend Points on fixed-reward Campaign entries. Coins, Energy, and XP are never used here."
        title="Campaigns"
      />
      {params.message ? (
        <Card className="border-red-400/20 bg-red-500/10">
          <p className="text-sm font-semibold text-red-100">{params.message}</p>
        </Card>
      ) : null}
      <Tabs
        tabs={campaignTabs.map((tab) => ({
          active: tab.value === activeTab,
          href: `/campaigns?tab=${tab.value}`,
          label: tab.label,
        }))}
      />
      <section>
        <SectionHeader
          description="Campaign rewards are fixed before each Campaign starts. Entries do not change the prize."
          title={`${campaignTabs.find((tab) => tab.value === activeTab)?.label ?? "Daily"} Campaigns`}
        />
        {campaigns.length ? (
          <div className="grid gap-4 lg:grid-cols-3">
            {campaigns.map((campaign) => {
              const userEntries = userEntriesByCampaign.get(campaign.id) ?? 0;
              const totalEntries = totalEntriesByCampaign.get(campaign.id) ?? 0;
              const disabledReason = getDisabledReason({
                endsAt: campaign.endsAt,
                entryCostPoints: campaign.entryCostPoints,
                maxEntriesPerUser: campaign.maxEntriesPerUser,
                startsAt: campaign.startsAt,
                status: campaign.status,
                userEntries,
                userPoints,
              });

              return (
                <Card glow={campaign.status === CampaignStatus.ACTIVE && campaign.endsAt > now} key={campaign.id}>
                  <div className="flex items-start justify-between gap-3">
                    <Badge tone={campaign.status === CampaignStatus.ACTIVE ? "red" : "neutral"}>
                      {statusLabel(campaign.status, campaign.endsAt, now)}
                    </Badge>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone="cyan">{formatCampaignType(campaign.type)}</Badge>
                      <Badge tone="neutral">Point entry only</Badge>
                    </div>
                  </div>
                  <h2 className="mt-5 text-xl font-black text-white">{campaign.title}</h2>
                  <p className="mt-2 text-sm text-zinc-400">{campaign.description}</p>
                  <div className="mt-5 rounded-lg border border-amber-300/20 bg-amber-300/[0.05] p-4">
                    <div className="flex items-start gap-3">
                      <Trophy className="mt-0.5 size-5 shrink-0 text-amber-200" />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-amber-100/80">Fixed Reward</p>
                        <p className="mt-1 font-black text-white">{campaign.prizeTitle}</p>
                        <p className="mt-1 text-sm text-zinc-400">{campaign.prizeDescription}</p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-5 space-y-3">
                    <Row label="Reward Type" value={prizeTypeLabel(campaign.prizeType)} />
                    <Row label="Entry Cost" value={`${campaign.entryCostPoints.toLocaleString("en-US")} Points`} />
                    <Row label="Your Points" value={userPoints.toLocaleString("en-US")} />
                    <Row label="Max Entries" value={`${campaign.maxEntriesPerUser} per player`} />
                    <Row label="Your Entries" value={`${userEntries}/${campaign.maxEntriesPerUser}`} />
                    <Row label="Total Entries" value={totalEntries.toLocaleString("en-US")} />
                  </div>
                  <div className="mt-5">
                    <Countdown
                      label={campaign.endsAt > now ? "Ends" : "Ended"}
                      value={formatCampaignDate(campaign.endsAt)}
                    />
                  </div>
                  <CampaignEntryForm
                    campaignId={campaign.id}
                    disabledReason={disabledReason}
                    entryCostPoints={campaign.entryCostPoints}
                    userPoints={userPoints}
                  />
                  <div className="mt-4 grid gap-2 text-xs text-zinc-500 sm:grid-cols-2">
                    <span className="inline-flex items-center gap-2">
                      <Hexagon className="size-3.5 text-red-300" />
                      Entries use Points only.
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="size-3.5 text-red-300" />
                      No free entries.
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState
            description="No Campaigns are available in this view yet. Check another tab for active or completed Campaigns."
            icon={Gift}
            title="No Campaigns Found"
          />
        )}
      </section>
    </div>
  );
}

function getActiveTab(tab: string | undefined): CampaignTab {
  const normalized = tab?.toLowerCase();

  return campaignTabs.some((item) => item.value === normalized) ? (normalized as CampaignTab) : "daily";
}

function getCampaignWhere(tab: CampaignTab, now: Date) {
  if (tab === "ended") {
    return {
      OR: [
        { status: { in: [CampaignStatus.ENDED, CampaignStatus.WINNER_SELECTED] } },
        {
          endsAt: { lte: now },
          status: CampaignStatus.ACTIVE,
        },
      ],
    };
  }

  return {
    endsAt: { gt: now },
    status: { in: [CampaignStatus.ACTIVE, CampaignStatus.DRAFT] },
    type: tab.toUpperCase() as CampaignType,
  };
}

function getDisabledReason({
  endsAt,
  entryCostPoints,
  maxEntriesPerUser,
  startsAt,
  status,
  userEntries,
  userPoints,
}: {
  endsAt: Date;
  entryCostPoints: number;
  maxEntriesPerUser: number;
  startsAt: Date;
  status: CampaignStatus;
  userEntries: number;
  userPoints: number;
}) {
  const now = new Date();

  if (status !== CampaignStatus.ACTIVE) {
    return "Campaign is not open for entries.";
  }

  if (startsAt > now) {
    return "Campaign has not started yet.";
  }

  if (endsAt <= now) {
    return "Campaign has ended.";
  }

  if (userEntries >= maxEntriesPerUser) {
    return "Campaign entry limit reached.";
  }

  if (userPoints < entryCostPoints) {
    return "Not enough Points. Build more through Missions, reward tasks, or referrals.";
  }

  return null;
}

function statusLabel(status: CampaignStatus, endsAt: Date, now: Date) {
  if (status === CampaignStatus.ACTIVE && endsAt <= now) {
    return "Ended";
  }

  return status
    .toLowerCase()
    .split("_")
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

function prizeTypeLabel(type: string) {
  return type
    .toLowerCase()
    .split("_")
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

function formatCampaignDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
  }).format(date);
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md bg-white/[0.04] px-3 py-2 text-sm">
      <span className="text-zinc-500">{label}</span>
      <span className="text-right font-semibold text-white">{value}</span>
    </div>
  );
}
