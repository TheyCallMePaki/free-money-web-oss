import { BatteryCharging, CirclePlay, Hexagon, ListChecks } from "lucide-react";

import { convertEnergyShardsAction, submitTaskAction } from "@/app/earn/actions";
import { LiveCooldownStatCard } from "@/components/earn/LiveCooldownStatCard";
import { RewardVideoCard } from "@/components/earn/RewardVideoCard";
import { Badge, Button, Card, PageHeader, ProgressBar, SectionHeader, StatCard } from "@/components/ui";
import { requireCurrentUser } from "@/lib/auth";
import { getWalletWithDailyEnergy } from "@/lib/daily-energy";
import { getEconomySettings } from "@/lib/economy-config";
import { prisma } from "@/lib/prisma";
import { rewardVideoService } from "@/lib/reward-videos";
import { formatNumber } from "@/lib/utils";

type EarnPageProps = {
  searchParams?: Promise<{
    message?: string;
  }>;
};

export default async function EarnPage({ searchParams }: EarnPageProps) {
  const user = await requireCurrentUser();
  const params = (await searchParams) ?? {};
  const walletState = await getWalletWithDailyEnergy(user.id);
  const settings = await getEconomySettings();
  const earnState = await rewardVideoService.getEarnState(user.id);
  const taskCompletions = await prisma.taskCompletion.findMany({
    orderBy: { createdAt: "desc" },
    where: {
      taskId: { in: earnState.tasks.map((task) => task.id) },
      userId: user.id,
    },
  });
  const taskStatusByTaskId = new Map(taskCompletions.map((completion) => [completion.taskId, completion.status]));
  const shardProgress = (walletState.wallet.energyShardBalance / settings.energyShardsPerEnergy) * 100;
  const canConvertShards = walletState.wallet.energyShardBalance >= settings.energyShardsPerEnergy;
  const cooldownUntil = earnState.cooldownUntil?.toISOString() ?? null;
  const resetLabel = formatReset(earnState.nextResetAt, earnState.timezone);

  return (
    <div className="space-y-8">
      <PageHeader
        description="Reward videos and task rewards are wired for future partners, with development-only simulation for economy testing."
        title="Reward Tasks"
      />

      {params.message ? (
        <Card className="border-red-400/20 bg-red-500/10 p-4">
          <p className="text-sm font-semibold text-red-100">{params.message}</p>
        </Card>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          detail={`${earnState.today.rewardVideosCompleted}/${earnState.dailyLimits.maxRewardVideos} today`}
          icon={CirclePlay}
          label="Reward Videos"
          value={formatNumber(earnState.completedToday)}
        />
        <StatCard
          detail={`${earnState.today.pointsEarned}/${earnState.dailyLimits.maxPoints} daily max`}
          icon={Hexagon}
          label="Points Today"
          tone="violet"
          value={formatNumber(earnState.today.pointsEarned)}
        />
        <StatCard
          detail={`${earnState.today.energyShardsEarned}/${earnState.dailyLimits.maxEnergyShards} daily max`}
          icon={BatteryCharging}
          label="Shards Today"
          tone="cyan"
          value={formatNumber(earnState.today.energyShardsEarned)}
        />
        <LiveCooldownStatCard cooldownUntil={cooldownUntil} resetLabel={resetLabel} />
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <Card glow>
          <SectionHeader description="Real providers are not connected yet; production stays disabled by default." title="Reward Videos" />
          <div className="grid gap-4 lg:grid-cols-3">
            {earnState.cards.map((card) => (
              <RewardVideoCard
                canSimulate={earnState.canSimulate}
                cooldownUntil={cooldownUntil}
                key={card.adType}
                {...card}
              />
            ))}
          </div>
        </Card>

        <Card id="energy-store">
          <SectionHeader
            description="Energy Shards are playtime only. Refill Energy to play more games after using your daily Energy."
            title="Energy Store"
          />
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-3xl font-black text-white">
                {walletState.wallet.energyShardBalance}/{settings.energyShardsPerEnergy}
              </p>
              <p className="mt-1 text-sm text-zinc-500">Energy Shards ready</p>
            </div>
            <Badge tone={canConvertShards ? "cyan" : "neutral"}>{canConvertShards ? "Ready" : "Collect More"}</Badge>
          </div>
          <ProgressBar className="mt-5" tone="cyan" value={shardProgress} />
          <form action={convertEnergyShardsAction} className="mt-5">
            <Button disabled={!canConvertShards} sound="energyRefill" type="submit" variant="secondary">
              Refill Energy
            </Button>
          </form>
        </Card>
      </section>

      <Card>
        <SectionHeader description="Task verification is scaffolded for manual review and future automation." title="Tasks" />
        <div className="grid gap-4 md:grid-cols-2">
          {earnState.tasks.map((task) => (
            <div className="rounded-md border border-white/10 bg-white/[0.04] p-4" key={task.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-red-500/10 text-red-200">
                    <ListChecks className="size-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white">{task.title}</h3>
                    <p className="mt-1 text-sm text-zinc-400">{task.description}</p>
                  </div>
                </div>
                <Badge tone="neutral">{taskStatusByTaskId.get(task.id) ?? (task.verificationType === "MANUAL" ? "Manual" : "Auto Later")}</Badge>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 text-sm text-zinc-300">
                {task.rewardPoints ? <Badge tone="red">+{task.rewardPoints} Points</Badge> : null}
                {task.rewardCoins ? <Badge tone="cyan">+{task.rewardCoins} Coins</Badge> : null}
                {task.rewardEnergyShards ? <Badge tone="gold">+{task.rewardEnergyShards} Shards</Badge> : null}
              </div>
              <form action={submitTaskAction} className="mt-4">
                <input name="taskId" type="hidden" value={task.id} />
                <Button
                  disabled={taskStatusByTaskId.get(task.id) === "PENDING"}
                  type="submit"
                  variant="secondary"
                >
                  {taskStatusByTaskId.get(task.id) === "PENDING" ? "Review Pending" : "Send for Review"}
                </Button>
              </form>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function formatReset(date: Date, timezone: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
    timeZoneName: "short",
  }).format(date);
}
