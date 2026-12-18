"use client";

import Link from "next/link";
import {
  BatteryCharging,
  CircleDot,
  Clock3,
  ListChecks,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Store,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";

import { useSound } from "@/components/sound";
import { Badge, Button, Card, Modal, ProgressBar } from "@/components/ui";
import { cn, formatNumber } from "@/lib/utils";

export function GameShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative space-y-5", className)}>
      <div className="pointer-events-none absolute -inset-x-4 -top-4 -z-10 h-48 bg-[radial-gradient(circle_at_top,rgba(239,68,68,0.13),transparent_68%)]" />
      {children}
    </div>
  );
}

export function GameHeader({
  balances,
  children,
  status,
  subtitle,
  title,
}: {
  balances?: { coins: number; energy: number; xp: number };
  children?: ReactNode;
  status?: string;
  subtitle?: string;
  title: string;
}) {
  return (
    <Card glow className="overflow-hidden p-4">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-300/80 to-transparent" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-300">Live Challenge</p>
          <h1 className="mt-1 text-2xl font-black text-white md:text-3xl">{title}</h1>
          {subtitle ? <p className="mt-2 max-w-2xl text-sm text-zinc-400">{subtitle}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {balances ? (
            <>
              <Badge tone="cyan">
                <BatteryCharging className="mr-1 size-3" />
                {balances.energy} Energy
              </Badge>
              <Badge tone="neutral">
                <CircleDot className="mr-1 size-3" />
                {formatNumber(balances.coins)} Coins
              </Badge>
              <Badge tone="red">
                <Sparkles className="mr-1 size-3" />
                {formatNumber(balances.xp)} XP
              </Badge>
            </>
          ) : null}
          {status ? <Badge tone={status === "COMPLETED" ? "cyan" : "red"}>{status}</Badge> : null}
        </div>
      </div>
      {children ? <div className="mt-4">{children}</div> : null}
    </Card>
  );
}

export function GameStatCard({
  className,
  icon: Icon,
  label,
  value,
}: {
  className?: string;
  icon: LucideIcon;
  label: string;
  value: ReactNode;
}) {
  return (
    <div className={cn("rounded-md border border-white/10 bg-white/[0.04] p-3 game-card-hover", className)}>
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-zinc-500">
        <Icon className="size-3.5 text-red-300" />
        {label}
      </div>
      <div className="mt-2 text-lg font-black tabular-nums text-white">{value}</div>
    </div>
  );
}

export function GameResultModal({
  actions,
  activeMissions = [],
  coins,
  energyLeft,
  levelProgress,
  leveledUp = false,
  open,
  pointsNeededForDailyCampaign,
  score,
  title = "Challenge Complete",
  xp,
}: {
  actions: ReactNode;
  activeMissions?: Array<{
    completed: boolean;
    progressPercent: number;
    progressValue: number;
    rewardPoints: number;
    targetValue: number;
    title: string;
  }>;
  coins: number;
  energyLeft?: number;
  levelProgress?: {
    level: number;
    name: string;
    progress: number;
    xpToNextLevel: number;
  };
  leveledUp?: boolean;
  open: boolean;
  pointsNeededForDailyCampaign?: number;
  score: number;
  title?: string;
  xp: number;
}) {
  const { playSound } = useSound();
  const announcedRef = useRef(false);

  useEffect(() => {
    if (!open || announcedRef.current) {
      return;
    }

    announcedRef.current = true;
    playSound("result");
    window.setTimeout(() => playSound("coin"), 120);
    window.setTimeout(() => playSound("xp"), 240);

    if (leveledUp) {
      window.setTimeout(() => playSound("levelUp"), 380);
    }
  }, [leveledUp, open, playSound]);

  return (
    <Modal open={open} title={title}>
      <div className="animate-result-enter space-y-5">
        <div className="rounded-lg border border-red-400/20 bg-red-500/[0.08] p-5 text-center animate-success-glow">
          <Trophy className="mx-auto size-9 text-amber-200" />
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.24em] text-red-200">Final Score</p>
          <ScoreCounter className="mt-1 text-4xl" value={score} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <GameStatCard
            icon={CircleDot}
            label="Coins"
            value={<AnimatedCurrencyCounter sound="coin" value={coins} prefix="+" />}
          />
          <GameStatCard
            icon={Sparkles}
            label="XP"
            value={<AnimatedCurrencyCounter sound="xp" value={xp} prefix="+" />}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {levelProgress ? (
            <div className="rounded-md border border-white/10 bg-white/[0.04] p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Level Progress</p>
                  <p className="mt-1 text-sm font-black text-white">
                    Level {levelProgress.level} - {levelProgress.name}
                  </p>
                </div>
                <Sparkles className="size-4 text-red-200" />
              </div>
              <ProgressBar className="mt-3" tone="cyan" value={levelProgress.progress} />
              <p className="mt-2 text-xs text-zinc-500">
                {levelProgress.xpToNextLevel} XP to next level
              </p>
            </div>
          ) : null}
          {typeof energyLeft === "number" || typeof pointsNeededForDailyCampaign === "number" ? (
            <div className="rounded-md border border-white/10 bg-white/[0.04] p-3">
              {typeof energyLeft === "number" ? (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Energy Left</p>
                  <Badge tone={energyLeft > 1 ? "cyan" : "neutral"}>{energyLeft} Energy</Badge>
                </div>
              ) : null}
              {typeof pointsNeededForDailyCampaign === "number" ? (
                <p className="mt-3 text-sm font-semibold text-white">
                  {pointsNeededForDailyCampaign > 0
                    ? `You need ${pointsNeededForDailyCampaign} more Points for Daily Campaign`
                    : "Daily Campaign entry is ready."}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
        {activeMissions.length ? (
          <div className="rounded-md border border-white/10 bg-black/25 p-3">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              <ListChecks className="size-3.5 text-red-300" />
              Active Mission Progress
            </div>
            <div className="space-y-3">
              {activeMissions.map((mission) => (
                <div key={mission.title}>
                  <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold text-zinc-200">{mission.title}</span>
                    <span className="shrink-0 text-xs text-zinc-500">
                      {mission.progressValue}/{mission.targetValue} - {mission.rewardPoints} Points
                    </span>
                  </div>
                  <ProgressBar tone={mission.completed ? "cyan" : "red"} value={mission.progressPercent} />
                </div>
              ))}
            </div>
          </div>
        ) : null}
        <div className="grid gap-2 sm:grid-cols-2">{actions}</div>
      </div>
    </Modal>
  );
}

export function EnergyCostBadge({ cost }: { cost: number }) {
  return (
    <Badge tone="neutral">
      <BatteryCharging className="mr-1 size-3" />
      {cost} Energy
    </Badge>
  );
}

export function CoinsRewardPreview({ max, min = 0 }: { max: number; min?: number }) {
  return <GameStatCard icon={CircleDot} label="Coins" value={`${min}-${max}`} />;
}

export function XPRewardPreview({ max, min = 5 }: { max: number; min?: number }) {
  return <GameStatCard icon={Sparkles} label="XP" value={`${min}-${max}`} />;
}

export function PlayAgainButton({
  children = "Play Again",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { children?: ReactNode }) {
  return (
    <Button className={cn("w-full", props.className)} sound={["energy", "gameStart"]} {...props}>
      <RotateCcw className="size-4" />
      {children}
    </Button>
  );
}

export function GameOverState({
  actionHref = "/games",
  actionLabel = "Back to Games",
  description,
  score,
  title = "Run Complete",
}: {
  actionHref?: string;
  actionLabel?: string;
  description: string;
  score?: number;
  title?: string;
}) {
  return (
    <Card glow className="text-center">
      <Trophy className="mx-auto size-10 text-amber-200" />
      <h2 className="mt-4 text-2xl font-black text-white">{title}</h2>
      {typeof score === "number" ? <ScoreCounter className="mt-2 text-4xl" value={score} /> : null}
      <p className="mx-auto mt-3 max-w-lg text-sm text-zinc-400">{description}</p>
      <Link className="mt-5 inline-flex" href={actionHref}>
        <Button>
          <Play className="size-4" />
          {actionLabel}
        </Button>
      </Link>
    </Card>
  );
}

export function DifficultyMeter({
  label = "Difficulty",
  value,
}: {
  label?: string;
  value: number;
}) {
  return (
    <div className="rounded-md border border-white/10 bg-white/[0.04] p-3">
      <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
        <span>{label}</span>
        <span>{Math.round(Math.max(0, Math.min(100, value)))}%</span>
      </div>
      <ProgressBar tone="cyan" value={value} />
    </div>
  );
}

export function DangerMeter({ label = "Danger", value }: { label?: string; value: number }) {
  const safeValue = Math.max(0, Math.min(100, value));

  return (
    <div className={cn("rounded-md border border-white/10 bg-white/[0.04] p-3", safeValue >= 75 && "animate-danger-pulse")}>
      <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
        <span className="inline-flex items-center gap-2">
          <ShieldAlert className="size-3.5 text-red-300" />
          {label}
        </span>
        <span>{Math.round(safeValue)}%</span>
      </div>
      <ProgressBar value={safeValue} />
    </div>
  );
}

export function ScoreCounter({ className, value }: { className?: string; value: number }) {
  return (
    <span className={cn("font-black tabular-nums text-white", className)}>
      <CountUpValue value={value} />
    </span>
  );
}

export function AnimatedCurrencyCounter({
  className,
  prefix = "",
  sound,
  value,
}: {
  className?: string;
  prefix?: string;
  sound?: "coin" | "xp";
  value: number;
}) {
  const { playSound } = useSound();

  useEffect(() => {
    if (value > 0 && sound) {
      playSound(sound);
    }
  }, [playSound, sound, value]);

  return (
    <span className={cn("tabular-nums", className)}>
      {prefix}
      <CountUpValue value={value} />
    </span>
  );
}

export function LowEnergyState({
  currentEnergy,
  energyShards,
  energyStoreHref = "/store/energy",
  nextResetAt,
  shardsPerEnergy,
  timezone,
}: {
  currentEnergy: number;
  energyShards: number;
  energyStoreHref?: string;
  nextResetAt?: Date | string;
  shardsPerEnergy: number;
  timezone?: string;
}) {
  const resetLabel = nextResetAt
    ? new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: timezone,
      }).format(new Date(nextResetAt))
    : "tomorrow";

  return (
    <Card className="overflow-hidden border-cyan-300/20 bg-cyan-400/[0.07]">
      <div className="relative grid gap-5 lg:grid-cols-[1fr_18rem] lg:items-center">
        <div>
          <Badge tone="cyan">Low Energy</Badge>
          <h2 className="mt-3 text-xl font-black text-white">
            {currentEnergy > 0 ? `${currentEnergy} Energy remaining` : "Energy is empty"}
          </h2>
          <p className="mt-2 text-sm text-zinc-300">
            Energy Shards refill Energy so you can keep playing.
          </p>
          <p className="mt-2 text-sm text-zinc-500">
            You have {energyShards} Energy Shards. {shardsPerEnergy} Energy Shards refill 1 Energy and do not add
            Points, Coins, Campaign entries, or prize chances.
          </p>
          <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-md border border-white/10 bg-black/25 p-3">
              <div className="flex items-center gap-2 text-zinc-300">
                <Clock3 className="size-4 text-cyan-200" />
                <span className="font-semibold">Daily refresh</span>
              </div>
              <p className="mt-1 text-zinc-500">Daily Energy refills up to 10 every 24 hours. Next refresh: {resetLabel}.</p>
            </div>
            <div className="rounded-md border border-white/10 bg-black/25 p-3">
              <div className="flex items-center gap-2 text-zinc-300">
                <ListChecks className="size-4 text-red-200" />
                <span className="font-semibold">Tasks and videos</span>
              </div>
              <p className="mt-1 text-zinc-500">Partner tasks and reward videos are placeholders until active.</p>
            </div>
          </div>
        </div>
        <div className="space-y-3">
          <EnergyShardProgress energyShards={energyShards} shardsPerEnergy={shardsPerEnergy} />
          <Link className="block" href={energyStoreHref}>
            <Button className="w-full" sound="energyRefill">
              <Store className="size-4" />
              Refill Energy
            </Button>
          </Link>
        </div>
      </div>
    </Card>
  );
}

export function EnergyShardProgress({
  energyShards,
  shardsPerEnergy,
}: {
  energyShards: number;
  shardsPerEnergy: number;
}) {
  const safeTarget = Math.max(1, shardsPerEnergy);
  const progress = Math.min(100, (energyShards / safeTarget) * 100);
  const remaining = Math.max(0, safeTarget - energyShards);

  return (
    <div className={cn("rounded-md border border-white/10 bg-black/25 p-3", remaining === 0 && "animate-energy-refill")}>
      <div className="mb-2 flex items-center justify-between text-xs font-semibold">
        <span className="text-zinc-300">Next Energy refill</span>
        <span className="tabular-nums text-cyan-100">
          {Math.min(energyShards, safeTarget)}/{safeTarget}
        </span>
      </div>
      <ProgressBar tone="cyan" value={progress} />
      <p className="mt-2 text-xs text-zinc-500">
        {remaining === 0 ? "Ready to refill Energy." : `${remaining} more Energy Shard${remaining === 1 ? "" : "s"} needed.`}
      </p>
    </div>
  );
}

function CountUpValue({ value }: { value: number }) {
  const [displayValue, setDisplayValue] = useState(0);
  const displayValueRef = useRef(0);

  useEffect(() => {
    const startValue = displayValueRef.current;
    const difference = value - startValue;
    const startedAt = performance.now();
    let frameId = 0;

    function tick(now: number) {
      const progress = Math.min(1, (now - startedAt) / 650);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = Math.round(startValue + difference * eased);
      displayValueRef.current = nextValue;
      setDisplayValue(nextValue);

      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    }

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  return formatNumber(displayValue);
}
