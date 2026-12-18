import Link from "next/link";
import { BatteryCharging, CircleDot, Flame, Gamepad2, Gift, Hexagon, Sparkles, Target, Trophy } from "lucide-react";
import { redirect } from "next/navigation";

import {
  Badge,
  Button,
  Card,
  Countdown,
  DataTable,
  EnergyBar,
  PageHeader,
  ProgressBar,
  SectionHeader,
  StatCard,
} from "@/components/ui";
import { campaigns, games, leaderboard } from "@/data/mock";
import { getWalletWithDailyEnergy } from "@/lib/daily-energy";
import { requireCurrentUser } from "@/lib/auth";
import { formatReward, missionRewardLabel, retentionService } from "@/lib/retention";
import { formatNumber } from "@/lib/utils";

export default async function DashboardPage() {
  const user = await requireCurrentUser();

  if (!user.profileCompletedAt && user.role !== "ADMIN") {
    redirect("/onboarding");
  }

  const [walletState, missionCenter] = await Promise.all([
    getWalletWithDailyEnergy(user.id),
    retentionService.getMissionCenter(user.id),
  ]);
  const wallet = walletState.wallet;
  const pointsNeededForDailyEntry = Math.max(0, campaigns[0].cost - wallet.pointBalance);
  const weeklyProgress = missionCenter.weekly.length
    ? Math.round(
        missionCenter.weekly.reduce((sum, mission) => sum + Math.min(100, mission.progressPercent), 0) /
          missionCenter.weekly.length,
      )
    : 0;
  const dailyMissions = missionCenter.daily.slice(0, 4);

  return (
    <div className="space-y-8">
      <PageHeader
        actions={
          <>
            <Link href="/missions">
              <Button variant="secondary">
                <Target className="size-4" />
                View Missions
              </Button>
            </Link>
            <Link href="/games">
              <Button>
                <Gamepad2 className="size-4" />
                Play Now
              </Button>
            </Link>
          </>
        }
        description="Keep your streak alive, spend today's Energy, complete Missions, and build Points for Campaign entries."
        title="Home"
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <StatCard
          detail="Used to start games"
          icon={BatteryCharging}
          label="Energy"
          value={formatNumber(walletState.energy.currentEnergy)}
        />
        <StatCard
          detail="Refill Energy for more playtime"
          icon={BatteryCharging}
          label="Energy Shards"
          tone="cyan"
          value={formatNumber(wallet.energyShardBalance)}
        />
        <StatCard detail="For rooms, features, and cosmetics" icon={CircleDot} label="Coins" tone="cyan" value={formatNumber(wallet.coinBalance)} />
        <StatCard detail="For Campaign entries" icon={Hexagon} label="Points" tone="violet" value={formatNumber(wallet.pointBalance)} />
        <StatCard detail={`Level ${wallet.level}`} icon={Sparkles} label="XP" tone="gold" value={formatNumber(wallet.xpBalance)} />
      </section>

      <section className="grid gap-4 lg:grid-cols-4">
        <ActionCard
          detail={`Day ${missionCenter.streak.currentDay}/7. Next: ${formatReward(missionCenter.streak.nextReward)}.`}
          href="/missions"
          icon={Flame}
          title="Continue Streak"
          tone="gold"
        />
        <ActionCard
          detail={`${walletState.energy.currentEnergy} Energy ready. Daily refills up to ${walletState.energy.dailyFreeEnergy}.`}
          href="/games"
          icon={BatteryCharging}
          title="Use Today's Energy"
          tone="red"
        />
        <ActionCard
          detail="Daily Missions feed Points and weekly progress."
          href="/missions"
          icon={Target}
          title="Complete Missions"
          tone="cyan"
        />
        <ActionCard
          detail={
            pointsNeededForDailyEntry > 0
              ? `${formatNumber(pointsNeededForDailyEntry)} more Points for entry.`
              : "You have enough Points for an entry."
          }
          href="/campaigns"
          icon={Gift}
          title="Enter Campaign"
          tone="red"
        />
      </section>

      <section className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <Card glow>
          <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
            <div>
              <Badge tone="red">Active Daily Campaign</Badge>
              <h2 className="mt-4 text-2xl font-black text-white">{campaigns[0].title}</h2>
              <p className="mt-2 max-w-xl text-sm text-zinc-400">{campaigns[0].description}</p>
            </div>
            <Countdown label="Ends" value={campaigns[0].endsIn} />
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <Metric label="Entry Cost" value={`${campaigns[0].cost} Points`} />
            <Metric label="Prize" value={campaigns[0].prize} />
            <Metric label="Your Entries" value={`${campaigns[0].entries}/${campaigns[0].maxEntries}`} />
          </div>
          <div className="mt-5 rounded-lg border border-white/10 bg-black/25 p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-semibold text-white">
                {pointsNeededForDailyEntry > 0
                  ? `You need ${formatNumber(pointsNeededForDailyEntry)} more Points to enter.`
                  : "Daily Campaign entry is ready."}
              </p>
              <Link href={pointsNeededForDailyEntry > 0 ? "/missions" : "/campaigns"}>
                <Button className="w-full sm:w-auto" variant={pointsNeededForDailyEntry > 0 ? "secondary" : "primary"}>
                  {pointsNeededForDailyEntry > 0 ? "Build Points" : "Enter Campaign"}
                </Button>
              </Link>
            </div>
          </div>
        </Card>

        <Card>
          <Badge tone="cyan">Active Weekly Campaign</Badge>
          <h2 className="mt-4 text-xl font-black text-white">{campaigns[1].title}</h2>
          <p className="mt-2 text-sm text-zinc-400">{campaigns[1].description}</p>
          <div className="mt-5 space-y-4">
            <Metric label="Entry Cost" value={`${campaigns[1].cost} Points`} />
            <Countdown label="Ends" value={campaigns[1].endsIn} />
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-semibold text-white">Your weekly progress</span>
                <span className="text-zinc-400">{weeklyProgress}%</span>
              </div>
              <ProgressBar value={weeklyProgress} tone="cyan" />
            </div>
          </div>
        </Card>
      </section>

      <section className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <div>
          <SectionHeader description="Quick objectives for retention and progression." title="Daily Missions" />
          <div className="space-y-3">
            {dailyMissions.map((mission) => (
              <Card className="p-4 animate-soft-pop" key={mission.id}>
                <div className="flex gap-4">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-md bg-red-500/10 text-red-200">
                    {mission.completed ? <Trophy className="size-5" /> : <Target className="size-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-white">{mission.title}</h3>
                        <p className="mt-1 text-sm text-zinc-500">{mission.description}</p>
                      </div>
                      <Badge tone={mission.completed ? "red" : "neutral"}>{missionRewardLabel(mission)}</Badge>
                    </div>
                    <ProgressBar className="mt-4" value={mission.progressPercent} />
                    <p className="mt-2 text-xs font-semibold text-zinc-500">
                      {mission.progressValue}/{mission.targetValue}
                    </p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>

        <div>
          <SectionHeader description="Energy-based games with placeholder balancing." title="Games Grid" />
          <div className="grid gap-4 sm:grid-cols-2">
            {games.map((game) => (
              <Card className="overflow-hidden p-0" key={game.title}>
                <div className={`h-24 bg-gradient-to-br ${game.accent}`} />
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-bold text-white">{game.title}</h3>
                    <Badge tone={game.status === "Ready" ? "red" : "neutral"}>{game.status}</Badge>
                  </div>
                  <p className="mt-2 text-sm text-zinc-400">{game.description}</p>
                  <div className="mt-4 flex items-center justify-between gap-3 text-sm text-zinc-400">
                    <span>{game.energyCost} Energy</span>
                    <span>Level {game.minLevel}+</span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[0.75fr_1.25fr]">
        <Card>
          <SectionHeader title="Streak Preview" />
          <div className="flex items-center gap-4">
            <div className="flex size-14 items-center justify-center rounded-lg bg-red-500/10 text-red-200 animate-streak-flare">
              <Flame className="size-7" />
            </div>
            <div>
              <p className="text-3xl font-black text-white">{missionCenter.streak.currentDay} days</p>
              <p className="text-sm text-zinc-500">
                Next reward: {formatReward(missionCenter.streak.nextReward)}
              </p>
            </div>
          </div>
          <ProgressBar className="mt-5" value={missionCenter.streak.progressPercent} tone="gold" />
          <EnergyBar
            currentEnergy={walletState.energy.currentEnergy}
            baseEnergy={walletState.energy.baseEnergy}
            bonusEnergy={walletState.energy.bonusEnergy}
            dailyFreeEnergy={walletState.energy.dailyFreeEnergy}
            energyShards={walletState.energy.energyShards}
            maxUsableEnergy={walletState.energy.maxUsableEnergy}
            nextResetAt={walletState.energy.nextResetAt}
            timezone={walletState.energy.timezone}
          />
        </Card>

        <Card>
          <SectionHeader title="Leaderboard Preview" />
          <DataTable
            columns={["Rank", "Player", "Level", "XP", "Streak"]}
            rows={leaderboard.slice(0, 4).map((row) => [
              `#${row.rank}`,
              row.player,
              row.level,
              formatNumber(row.xp),
              `${row.streak}d`,
            ])}
          />
        </Card>
      </section>
    </div>
  );
}

function ActionCard({
  detail,
  href,
  icon: Icon,
  title,
  tone,
}: {
  detail: string;
  href: string;
  icon: typeof Flame;
  title: string;
  tone: "red" | "cyan" | "gold";
}) {
  const tones = {
    cyan: "border-cyan-300/20 bg-cyan-300/10 text-cyan-100",
    gold: "border-amber-300/30 bg-amber-300/10 text-amber-100",
    red: "border-red-400/25 bg-red-500/10 text-red-100",
  };

  return (
    <Link href={href}>
      <Card className="h-full p-4 hover:-translate-y-0.5">
        <div className={`flex size-11 items-center justify-center rounded-md border ${tones[tone]}`}>
          <Icon className="size-5" />
        </div>
        <h2 className="mt-4 font-black text-white">{title}</h2>
        <p className="mt-2 text-sm text-zinc-400">{detail}</p>
      </Card>
    </Link>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-white/10 bg-white/[0.04] p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{label}</p>
      <p className="mt-2 text-lg font-bold text-white">{value}</p>
    </div>
  );
}
