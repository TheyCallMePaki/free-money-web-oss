import { Zap } from "lucide-react";

import { ProgressBar } from "@/components/ui/ProgressBar";

type EnergyBarProps = {
  baseEnergy: number;
  bonusEnergy: number;
  currentEnergy: number;
  dailyFreeEnergy: number;
  energyShards: number;
  maxUsableEnergy: number;
  nextResetAt: Date | string;
  timezone?: string;
};

export function EnergyBar({
  baseEnergy,
  bonusEnergy,
  currentEnergy,
  dailyFreeEnergy,
  energyShards,
  maxUsableEnergy,
  nextResetAt,
  timezone = "Europe/Paris",
}: EnergyBarProps) {
  const percent = (currentEnergy / Math.max(currentEnergy, maxUsableEnergy, 1)) * 100;
  const resetLabel = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
    timeZoneName: "short",
  }).format(new Date(nextResetAt));

  return (
    <div className="space-y-4">
      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
        <span className="inline-flex items-center gap-2 font-semibold text-white">
          <Zap className="size-4 text-red-300" />
          Energy
        </span>
        <span className="text-zinc-400">
          {currentEnergy} ready
        </span>
      </div>
      <ProgressBar value={percent} tone="red" />
      <div className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
        <EnergyMetric label="Daily" value={`${baseEnergy}/${dailyFreeEnergy}`} />
        <EnergyMetric label="Bonus" value={bonusEnergy} />
        <EnergyMetric label="Energy Shards" value={energyShards} />
        <EnergyMetric label="Next refresh" value={resetLabel} />
      </div>
      <p className="text-xs leading-5 text-zinc-500">
        Daily Energy refills up to {dailyFreeEnergy} every 24 hours. Bonus Energy from ads, purchases, or Energy Shards does not expire. Energy is only spent when you play games.
      </p>
    </div>
  );
}

function EnergyMetric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-md border border-white/10 bg-white/[0.04] px-3 py-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{label}</p>
      <p className="mt-1 font-bold text-white">{value}</p>
    </div>
  );
}
