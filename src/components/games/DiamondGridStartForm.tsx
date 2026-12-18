"use client";

import Link from "next/link";
import { BatteryCharging, Grid3X3, Play, ShieldAlert } from "lucide-react";
import { useMemo, useState } from "react";

import { startGameSessionAction } from "@/app/games/actions";
import { Button } from "@/components/ui";
import { diamondGridBombLimits, type DiamondGridSize } from "@/lib/game-rules";
import { cn } from "@/lib/utils";

type DiamondGridStartFormProps = {
  active: boolean;
  adminUnlimitedAccess?: boolean;
  hasEnergy: boolean;
  signedIn: boolean;
};

const gridSizes = [3, 4, 5, 6] as const;

export function DiamondGridStartForm({ active, adminUnlimitedAccess = false, hasEnergy, signedIn }: DiamondGridStartFormProps) {
  const [gridSize, setGridSize] = useState<DiamondGridSize>(4);
  const limits = diamondGridBombLimits[gridSize];
  const [bombCount, setBombCount] = useState<number>(limits.min);
  const invalid = bombCount < limits.min || bombCount > limits.max;
  const helper = useMemo(
    () => `${gridSize}x${gridSize} supports ${limits.min}-${limits.max} hazards.`,
    [gridSize, limits.max, limits.min],
  );

  function chooseGridSize(nextSize: DiamondGridSize) {
    const nextLimits = diamondGridBombLimits[nextSize];

    setGridSize(nextSize);
    setBombCount((current) => Math.min(nextLimits.max, Math.max(nextLimits.min, current)));
  }

  if (!active) {
    return (
      <Button className="w-full" disabled title="This Challenge is coming soon." type="button" variant="secondary">
        Coming Soon
      </Button>
    );
  }

  if (!signedIn) {
    return (
      <Link href="/login">
        <Button className="w-full" variant="secondary">
          Login to Play
        </Button>
      </Link>
    );
  }

  if (!hasEnergy && !adminUnlimitedAccess) {
    return (
      <Link href="/store/energy">
        <Button className="w-full" sound="energyRefill" variant="secondary">
          <BatteryCharging className="size-4" />
          More Playtime
        </Button>
      </Link>
    );
  }

  return (
    <form action={startGameSessionAction} className="space-y-4">
      <input name="gameSlug" type="hidden" value="diamond-grid" />
      <input name="gridSize" type="hidden" value={gridSize} />
      <div>
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-zinc-500">
          <Grid3X3 className="size-3.5 text-red-300" />
          Grid Size
        </div>
        <div className="grid grid-cols-4 gap-2">
          {gridSizes.map((size) => (
            <button
              className={cn(
                "rounded-md border px-3 py-2 text-sm font-black transition",
                size === gridSize
                  ? "border-red-300/70 bg-red-500/20 text-white shadow-[0_0_22px_rgba(239,68,68,0.16)]"
                  : "border-white/10 bg-white/[0.04] text-zinc-400 hover:border-red-300/35 hover:text-white",
              )}
              key={size}
              onClick={() => chooseGridSize(size)}
              type="button"
            >
              {size}x{size}
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-zinc-500">
          <ShieldAlert className="size-3.5 text-red-300" />
          Hazard Count
        </span>
        <input
          className={cn(
            "w-full rounded-md border bg-black/35 px-3 py-2 text-sm font-black text-white outline-none transition",
            invalid ? "border-red-300/70" : "border-white/10 focus:border-red-300/50",
          )}
          max={limits.max}
          min={limits.min}
          name="bombCount"
          onChange={(event) => setBombCount(Number(event.target.value))}
          type="number"
          value={bombCount}
        />
      </label>
      <p className={cn("text-xs", invalid ? "text-red-200" : "text-zinc-500")}>{helper}</p>
      {adminUnlimitedAccess && !hasEnergy ? (
        <p className="rounded-md border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 text-xs font-semibold text-cyan-100">
          Admin test play: Energy bypass logged.
        </p>
      ) : null}
      <Button className="w-full" disabled={invalid} sound={["energy", "gameStart"]} type="submit">
        <Play className="size-4" />
        Play
      </Button>
    </form>
  );
}
