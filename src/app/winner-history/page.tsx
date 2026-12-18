import { Medal, Trophy } from "lucide-react";

import { Badge, Card, DataTable, EmptyState, PageHeader, SectionHeader } from "@/components/ui";
import { formatCampaignType } from "@/lib/campaigns";
import { prisma } from "@/lib/prisma";

export default async function WinnerHistoryPage() {
  const winners = await prisma.campaignWinner.findMany({
    include: {
      campaign: {
        select: {
          title: true,
          type: true,
        },
      },
      user: {
        select: {
          username: true,
        },
      },
    },
    orderBy: { selectedAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-8">
      <PageHeader
        description="Transparent Campaign results for fixed Rewards and delivery follow-up."
        title="Winner History"
      />
      {winners.length ? (
        <>
          <Card className="border-amber-300/20 bg-amber-300/[0.04] shadow-[0_0_45px_rgba(251,191,36,0.12)]">
            <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
              <div>
                <Badge tone="gold">Winner Reveal</Badge>
                <h2 className="mt-4 text-2xl font-black text-white">{winners[0].campaign.title}</h2>
                <p className="mt-2 text-sm text-zinc-300">
                  {winners[0].user.username} earned {winners[0].prizeTitle}.
                </p>
              </div>
              <div className="flex size-16 items-center justify-center rounded-lg border border-amber-300/30 bg-amber-300/10 text-amber-100">
                <Trophy className="size-8" />
              </div>
            </div>
          </Card>
          <Card>
            <SectionHeader
              action={<Badge tone="gold">Gold moments only</Badge>}
              description="Winner rows show Campaign type, fixed Reward, and selection date."
              title="Campaign Results"
            />
            <DataTable
              columns={["Campaign", "Winner", "Prize", "Date", "Type"]}
              rows={winners.map((winner) => [
                winner.campaign.title,
                winner.user.username,
                winner.prizeTitle,
                formatDate(winner.selectedAt),
                formatCampaignType(winner.campaign.type),
              ])}
            />
          </Card>
        </>
      ) : (
        <EmptyState
          description="Winner history will appear after an admin selects a winner for an ended Campaign."
          icon={Medal}
          title="No Campaign Results Yet"
        />
      )}
    </div>
  );
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}
