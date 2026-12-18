"use client";

import { CirclePlay, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { simulateRewardVideoAction } from "@/app/earn/actions";
import { Badge, Button } from "@/components/ui";

type RewardVideoCardProps = {
  adType: string;
  canSimulate: boolean;
  config: {
    durationSeconds: number;
    enabled: boolean;
    rewardEnergyShards: number;
    rewardPoints: number;
  };
  cooldownUntil: string | null;
  title: string;
};

export function RewardVideoCard({
  adType,
  canSimulate,
  config,
  cooldownUntil,
  title,
}: RewardVideoCardProps) {
  const targetTime = useMemo(() => (cooldownUntil ? new Date(cooldownUntil).getTime() : null), [cooldownUntil]);
  const [now, setNow] = useState(() => Date.now());
  const remainingSeconds = getRemainingSeconds(targetTime, now);
  const cooldownActive = remainingSeconds > 0;

  useEffect(() => {
    if (!targetTime) {
      return;
    }

    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(interval);
  }, [targetTime]);

  return (
    <div className="rounded-md border border-white/10 bg-zinc-950/70 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex size-11 items-center justify-center rounded-md bg-red-500/10 text-red-200">
          <CirclePlay className="size-5" />
        </div>
        <Badge tone={config.enabled ? "cyan" : "neutral"}>
          {config.enabled ? "Enabled" : "Reward video coming soon"}
        </Badge>
      </div>
      <h3 className="mt-4 text-lg font-black text-white">{title}</h3>
      <p className="mt-2 text-sm text-zinc-400">{config.durationSeconds} seconds placeholder path.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Badge tone="red">+{config.rewardPoints} Points</Badge>
        {config.rewardEnergyShards ? <Badge tone="gold">+{config.rewardEnergyShards} Shards</Badge> : null}
      </div>
      {canSimulate && config.enabled ? (
        <form action={simulateRewardVideoAction} className="mt-5">
          <input name="adType" type="hidden" value={adType} />
          <Button className="w-full" disabled={cooldownActive} type="submit">
            <Sparkles className="size-4" />
            {cooldownActive ? `Ready in ${remainingSeconds}s` : "Simulate Complete"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}

function getRemainingSeconds(targetTime: number | null, now: number) {
  if (!targetTime) {
    return 0;
  }

  return Math.max(0, Math.ceil((targetTime - now) / 1000));
}
