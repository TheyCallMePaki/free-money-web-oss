import { BatteryCharging, CircleDot, Flame, Gift, Hexagon, Share2, Sparkles, Target, Trophy } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ChestType, ReferralStatus } from "@prisma/client";

import { claimChestAction, claimMissionAction, claimStreakAction } from "@/app/missions/actions";
import { CopyReferralButton } from "@/components/missions/CopyReferralButton";
import { Badge, Button, Card, EmptyState, PageHeader, ProgressBar, SectionHeader, Tabs } from "@/components/ui";
import { requireCurrentUser } from "@/lib/auth";
import { economyDefaults } from "@/lib/economy";
import { formatReward, missionRewardLabel, retentionService } from "@/lib/retention";
import { getTotalEnergy } from "@/lib/wallet";
import { formatNumber } from "@/lib/utils";

type MissionsPageProps = {
  searchParams?: Promise<{
    message?: string;
    tab?: string;
  }>;
};

export default async function MissionsPage({ searchParams }: MissionsPageProps) {
  const user = await requireCurrentUser();
  const params = (await searchParams) ?? {};
  const missionCenter = await retentionService.getMissionCenter(user.id);
  const wallet = user.wallet;
  const activeTab = isMissionTab(params.tab) ? params.tab : "daily";
  const activeMissions =
    activeTab === "weekly"
      ? missionCenter.weekly
      : activeTab === "one-time"
        ? missionCenter.oneTime
        : missionCenter.daily;

  return (
    <div className="space-y-8">
      <PageHeader
        description="Daily play loops, weekly goals, streaks, chests, levels, and referral progress with server-side Reward claims."
        title="Missions"
      />

      {params.message ? (
        <Card className="border-red-400/20 bg-red-500/10">
          <p className="text-sm font-semibold text-red-100">{params.message}</p>
        </Card>
      ) : null}

      <section className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Card glow>
          <div className="flex items-start justify-between gap-4">
            <div>
              <Badge tone={missionCenter.streak.canClaim ? "red" : "neutral"}>Daily Streak</Badge>
              <h2 className="mt-4 text-3xl font-black text-white">{missionCenter.streak.currentDay} / 7 days</h2>
              <p className="mt-2 text-sm text-zinc-400">
                Next claim: {formatReward(missionCenter.streak.nextReward)}
              </p>
            </div>
            <div className="flex size-14 items-center justify-center rounded-lg bg-red-500/10 text-red-200 animate-streak-flare">
              <Flame className="size-7" />
            </div>
          </div>
          <ProgressBar className="mt-5" tone="gold" value={missionCenter.streak.progressPercent} />
          <form action={claimStreakAction}>
            <Button className="mt-5 w-full" disabled={!missionCenter.streak.canClaim} sound="success" type="submit">
              <Flame className="size-4" />
              Claim Streak
            </Button>
          </form>
        </Card>

        <Card>
          <div className="flex items-start justify-between gap-4">
            <div>
              <Badge tone="cyan">{missionCenter.levelProgress.name}</Badge>
              <h2 className="mt-4 text-3xl font-black text-white">
                Level {missionCenter.levelProgress.level}
              </h2>
              <p className="mt-2 text-sm text-zinc-400">
                {formatNumber(wallet?.xpBalance ?? 0)} XP total. {formatNumber(missionCenter.levelProgress.xpToNextLevel)} XP to the next level.
              </p>
            </div>
            <div className="flex size-14 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-200">
              <Sparkles className="size-7" />
            </div>
          </div>
          <ProgressBar className="mt-5" tone="cyan" value={missionCenter.levelProgress.progress} />
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <Metric icon={Hexagon} label="Points" value={formatNumber(wallet?.pointBalance ?? 0)} />
            <Metric icon={CircleDot} label="Coins" value={formatNumber(wallet?.coinBalance ?? 0)} />
            <Metric icon={BatteryCharging} label="Energy" value={formatNumber(wallet ? getTotalEnergy(wallet) : 0)} />
          </div>
        </Card>
      </section>

      <section>
        <SectionHeader description="Chests unlock from daily play, daily mission completion, and weekly active days." title="Chests" />
        <div className="grid gap-4 lg:grid-cols-3">
          {Object.values(ChestType).map((chestType) => {
            const chest = missionCenter.chests[chestType];

            return (
              <Card key={chestType}>
                <div className="flex items-start justify-between gap-3">
                  <Badge tone={chest.unlocked ? "red" : "neutral"}>{chest.unlocked ? "Unlocked" : "Locked"}</Badge>
                  <Gift className={chest.unlocked && !chest.claimed ? "size-5 text-red-200 animate-chest-open" : "size-5 text-red-200"} />
                </div>
                <h2 className="mt-5 text-xl font-black text-white">{chest.label}</h2>
                <p className="mt-2 text-sm text-zinc-400">{chest.current}/{chest.target} progress</p>
                <ProgressBar className="mt-5" value={chest.target ? (chest.current / chest.target) * 100 : 0} />
                <form action={claimChestAction}>
                  <input name="chestType" type="hidden" value={chestType} />
                  <Button className="mt-5 w-full" disabled={!chest.unlocked || chest.claimed} sound="chestOpen" type="submit">
                    <Gift className="size-4" />
                    {chest.claimed ? "Claimed" : "Claim"}
                  </Button>
                </form>
              </Card>
            );
          })}
        </div>
      </section>

      <Tabs
        tabs={[
          { active: activeTab === "daily", href: "/missions?tab=daily", label: "Daily" },
          { active: activeTab === "weekly", href: "/missions?tab=weekly", label: "Weekly" },
          { active: activeTab === "one-time", href: "/missions?tab=one-time", label: "One-Time" },
        ]}
      >
        <MissionGrid missions={activeMissions} title={missionTabTitle(activeTab)} />
      </Tabs>

      <section>
        <SectionHeader description="Inviter reward is granted only after a verified friend completes three games." title="Referral Progress" />
        <Card>
          <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <Badge tone="red">Your Code</Badge>
              <div className="mt-4 rounded-md border border-red-400/30 bg-red-500/10 px-4 py-3 text-2xl font-black tracking-widest text-white">
                {user.referralCode}
              </div>
              <p className="mt-3 text-sm text-zinc-400">
                Reward: exactly {economyDefaults.referralRewardPoints} Points after the friend is active.
              </p>
              <CopyReferralButton code={user.referralCode} />
            </div>
            <div className="space-y-3">
              {missionCenter.referrals.length ? (
                missionCenter.referrals.map((referral) => (
                  <div className="rounded-md border border-white/10 bg-white/[0.04] p-4" key={referral.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-white">{referral.invitedUser.displayName}</p>
                        <p className="mt-1 text-sm text-zinc-500">{referral.invitedUser.username}</p>
                      </div>
                      <Badge tone={referral.status === ReferralStatus.REWARDED ? "red" : "neutral"}>
                        {referralStatusLabel(referral.status)}
                      </Badge>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-md border border-white/10 bg-white/[0.04] p-5">
                  <Share2 className="size-5 text-red-200" />
                  <p className="mt-3 text-sm text-zinc-400">No referral progress yet.</p>
                </div>
              )}
            </div>
          </div>
        </Card>
      </section>
    </div>
  );
}

function isMissionTab(value: string | undefined): value is "daily" | "weekly" | "one-time" {
  return value === "daily" || value === "weekly" || value === "one-time";
}

function missionTabTitle(tab: "daily" | "weekly" | "one-time") {
  const titles = {
    daily: "Daily Missions",
    "one-time": "One-Time Missions",
    weekly: "Weekly Missions",
  };

  return titles[tab];
}

function MissionGrid({
  missions,
  title,
}: {
  missions: Array<{
    claimed: boolean;
    completed: boolean;
    description: string;
    id: string;
    progressId: string | null;
    progressPercent: number;
    progressValue: number;
    targetValue: number;
    title: string;
    rewardPoints: number;
    rewardCoins: number;
    rewardXp: number;
    rewardEnergy: number;
    rewardEnergyShards: number;
  }>;
  title: string;
}) {
  return (
    <section className="mt-6">
      <SectionHeader title={title} />
      {missions.length ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {missions.map((mission) => (
            <Card glow={mission.completed && !mission.claimed} key={mission.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex size-12 items-center justify-center rounded-md bg-red-500/10 text-red-200">
                  {mission.completed ? <Trophy className="size-5" /> : <Target className="size-5" />}
                </div>
                <Badge tone={mission.completed ? "red" : "neutral"}>{missionRewardLabel(mission)}</Badge>
              </div>
              <h2 className="mt-5 text-xl font-black text-white">{mission.title}</h2>
              <p className="mt-2 text-sm text-zinc-400">{mission.description}</p>
              <ProgressBar className="mt-5" value={mission.progressPercent} />
              <p className="mt-3 text-sm font-semibold text-zinc-500">
                {mission.progressValue}/{mission.targetValue}
              </p>
              <form action={claimMissionAction}>
                <input name="progressId" type="hidden" value={mission.progressId ?? ""} />
                <Button
                  className="mt-5 w-full"
                  disabled={!mission.completed || mission.claimed || !mission.progressId}
                  sound="success"
                  type="submit"
                >
                  <Gift className="size-4" />
                  {mission.claimed ? "Claimed" : "Claim"}
                </Button>
              </form>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          description="This tab is clear for now. Keep playing and checking daily Mission refreshes."
          icon={Target}
          title="No Active Missions"
        />
      )}
    </section>
  );
}

function Metric({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="rounded-md border border-white/10 bg-white/[0.04] p-3">
      <div className="flex items-center gap-2 text-zinc-500">
        <Icon className="size-4" />
        <span className="text-xs font-semibold uppercase tracking-wider">{label}</span>
      </div>
      <p className="mt-2 font-bold text-white">{value}</p>
    </div>
  );
}

function referralStatusLabel(status: ReferralStatus) {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}
