"use client";

import { Minus, Plus, Volume1, Volume2, VolumeX } from "lucide-react";
import { useState } from "react";

import { useSound } from "@/components/sound/SoundProvider";
import { cn } from "@/lib/utils";

export function SoundControls({ compact = false }: { compact?: boolean }) {
  const { enabled, playSound, setVolume, toggleSound, volume } = useSound();
  const [mobileVolumeOpen, setMobileVolumeOpen] = useState(false);

  return (
    <div
      className={cn(
        "relative flex items-center gap-2 rounded-lg border border-white/10 bg-black/30 p-2",
        compact && "p-1.5",
      )}
    >
      <button
        aria-label={enabled ? "Turn sound off" : "Turn sound on"}
        aria-pressed={enabled}
        className="flex size-9 shrink-0 items-center justify-center rounded-md text-zinc-300 transition hover:bg-white/[0.07] hover:text-white active:scale-95"
        onClick={() => {
          toggleSound();

          if (!enabled) {
            window.setTimeout(() => playSound("click"), 0);
          }
        }}
        title={enabled ? "Sound on" : "Sound off"}
        type="button"
      >
        {enabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
      </button>
      {compact ? (
        <button
          aria-expanded={mobileVolumeOpen}
          aria-label="Adjust sound volume"
          className="flex size-9 items-center justify-center rounded-md text-zinc-300 transition hover:bg-white/[0.07] hover:text-white active:scale-95 sm:hidden"
          onClick={() => setMobileVolumeOpen((open) => !open)}
          type="button"
        >
          <Volume1 className="size-4" />
        </button>
      ) : null}
      <div className={cn("flex items-center gap-2", compact && "hidden sm:flex")}>
        <button
          aria-label="Lower sound volume"
          className="flex size-7 items-center justify-center rounded text-zinc-500 transition hover:bg-white/[0.07] hover:text-white active:scale-95"
          onClick={() => setVolume(volume - 0.05)}
          type="button"
        >
          <Minus className="size-3" />
        </button>
        <input
          aria-label="Sound volume"
          className="h-1.5 w-20 cursor-pointer accent-red-500"
          max="1"
          min="0"
          onChange={(event) => setVolume(Number(event.target.value))}
          step="0.05"
          type="range"
          value={volume}
        />
        <button
          aria-label="Raise sound volume"
          className="flex size-7 items-center justify-center rounded text-zinc-500 transition hover:bg-white/[0.07] hover:text-white active:scale-95"
          onClick={() => setVolume(volume + 0.05)}
          type="button"
        >
          <Plus className="size-3" />
        </button>
        <span className="w-8 text-right text-[11px] font-semibold tabular-nums text-zinc-500">
          {Math.round(volume * 100)}%
        </span>
      </div>
      {compact && mobileVolumeOpen ? (
        <div className="absolute left-0 top-[calc(100%+0.5rem)] z-50 flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-950 p-3 shadow-2xl shadow-black/60 sm:hidden">
          <button
            aria-label="Lower sound volume"
            className="flex size-8 items-center justify-center rounded text-zinc-400 transition hover:bg-white/[0.07] hover:text-white"
            onClick={() => setVolume(volume - 0.05)}
            type="button"
          >
            <Minus className="size-3.5" />
          </button>
          <input
            aria-label="Mobile sound volume"
            className="h-1.5 w-24 cursor-pointer accent-red-500"
            max="1"
            min="0"
            onChange={(event) => setVolume(Number(event.target.value))}
            step="0.05"
            type="range"
            value={volume}
          />
          <button
            aria-label="Raise sound volume"
            className="flex size-8 items-center justify-center rounded text-zinc-400 transition hover:bg-white/[0.07] hover:text-white"
            onClick={() => setVolume(volume + 0.05)}
            type="button"
          >
            <Plus className="size-3.5" />
          </button>
          <span className="w-8 text-right text-xs font-semibold tabular-nums text-zinc-300">
            {Math.round(volume * 100)}%
          </span>
        </div>
      ) : null}
    </div>
  );
}
