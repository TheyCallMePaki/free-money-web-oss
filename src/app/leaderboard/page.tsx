import { GameSessionStatus, UserRole, UserStatus } from "@prisma/client";
import { CircleDot, Sparkles, Trophy } from "lucide-react";

import { Badge, Card, DataTable, EmptyState, PageHeader, SectionHeader, StatCard, Tabs } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { formatNumber } from "@/lib/utils";

type LeaderboardPageProps = {
  searchParams?: Promise<{
    tab?: string;
  }>;
};

type LeaderboardTab = "xp" | "score" | "streak";

export default async function LeaderboardPage({ searchParams }: LeaderboardPageProps) {
  const params = (await searchParams) ?? {};
  const activeTab = isLeaderboardTab(params.tab) ? params.tab : "xp";
  const rows = await getLeaderboardRows(activeTab);
  const leader = rows[0] ?? null;

  return (
    <div className="space-y-8">
      <PageHeader
        description="Rank progress uses real XP, streak, and completed game-session data. Admin test activity is excluded."
        title="Leaderboard"
      />
      <section className="grid gap-4 md:grid-cols-3">
        <StatCard
          detail="Current top player"
          icon={Trophy}
          label="Season Lead"
          tone="gold"
          value={leader?.player ?? "No players yet"}
        />
        <StatCard
          detail="XP drives Rank progress"
          icon={Sparkles}
          label="Top XP"
          value={formatNumber(leader?.xp ?? 0)}
        />
        <StatCard
          detail="Completed Challenge score"
          icon={CircleDot}
          label="Top Score"
          tone="cyan"
          value={formatNumber(leader?.score ?? 0)}
        />
      </section>
      <Tabs
        tabs={[
          { active: activeTab === "xp", href: "/leaderboard?tab=xp", label: "XP" },
          { active: activeTab === "score", href: "/leaderboard?tab=score", label: "Scores" },
          { active: activeTab === "streak", href: "/leaderboard?tab=streak", label: "Streaks" },
        ]}
      />
      <Card>
        <SectionHeader
          action={<Badge tone="red">Live Season</Badge>}
          description="Only active user accounts that are visible on the leaderboard are included."
          title="Rank Table"
        />
        {rows.length ? (
          <DataTable
            columns={["Rank", "Player", "Level", "XP", "Best Score", "Games", "Streak"]}
            rows={rows.map((row, index) => [
              `#${index + 1}`,
              row.player,
              row.level,
              formatNumber(row.xp),
              formatNumber(row.score),
              formatNumber(row.gamesCompleted),
              `${row.streak}d`,
            ])}
          />
        ) : (
          <EmptyState
            description="Complete a Challenge to create the first public Rank entry."
            icon={Trophy}
            title="No Rank Data Yet"
          />
        )}
      </Card>
    </div>
  );
}

async function getLeaderboardRows(activeTab: LeaderboardTab) {
  const users = await prisma.user.findMany({
    include: {
      gameSessions: {
        select: { score: true },
        where: {
          status: GameSessionStatus.COMPLETED,
        },
      },
      streakState: true,
      wallet: true,
    },
    take: 100,
    where: {
      hideFromLeaderboard: false,
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    },
  });

  return users
    .map((user) => {
      const completedScores = user.gameSessions.flatMap((session) =>
        typeof session.score === "number" ? [session.score] : [],
      );

      return {
        gamesCompleted: completedScores.length,
        level: user.wallet?.level ?? 1,
        player: user.displayName || user.username,
        score: completedScores.length ? Math.max(...completedScores) : 0,
        streak: user.streakState?.currentDay ?? 0,
        xp: user.wallet?.xpBalance ?? 0,
      };
    })
    .filter((row) => row.xp > 0 || row.score > 0 || row.streak > 0)
    .sort((left, right) => {
      if (activeTab === "score") {
        return right.score - left.score || right.xp - left.xp || left.player.localeCompare(right.player);
      }

      if (activeTab === "streak") {
        return right.streak - left.streak || right.xp - left.xp || left.player.localeCompare(right.player);
      }

      return right.xp - left.xp || right.score - left.score || left.player.localeCompare(right.player);
    })
    .slice(0, 50);
}

function isLeaderboardTab(value: string | undefined): value is LeaderboardTab {
  return value === "xp" || value === "score" || value === "streak";
}
