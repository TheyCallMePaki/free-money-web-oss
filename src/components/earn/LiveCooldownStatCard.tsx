"use client";

import { Clock3 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { StatCard } from "@/components/ui";

export function LiveCooldownStatCard({
  cooldownUntil,
  resetLabel,
}: {
  cooldownUntil: string | null;
  resetLabel: string;
}) {
  const targetTime = useMemo(() => (cooldownUntil ? new Date(cooldownUntil).getTime() : null), [cooldownUntil]);
  const [now, setNow] = useState(() => Date.now());
  const remainingSeconds = getRemainingSeconds(targetTime, now);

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
    <StatCard
      detail={`Resets ${resetLabel}`}
      icon={Clock3}
      label="Cooldown"
      tone={remainingSeconds > 0 ? "red" : "gold"}
      value={remainingSeconds > 0 ? `${remainingSeconds}s` : "Ready"}
    />
  );
}

function getRemainingSeconds(targetTime: number | null, now: number) {
  if (!targetTime) {
    return 0;
  }

  return Math.max(0, Math.ceil((targetTime - now) / 1000));
}
