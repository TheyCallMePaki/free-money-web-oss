import { BatteryCharging, CircleDot, Hexagon, Sparkles } from "lucide-react";

import { CurrencyDisplay } from "@/components/ui/CurrencyDisplay";

export type WalletPillBalances = {
  coins: number;
  energy: number;
  points: number;
  xp: number;
};

export function WalletPill({ balances }: { balances?: WalletPillBalances | null }) {
  if (!balances) {
    return (
      <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm font-semibold text-zinc-300">
        Sign in to play
      </div>
    );
  }

  return (
    <div className="flex max-w-full items-center gap-1.5 overflow-x-auto rounded-lg border border-white/10 bg-black/30 p-1.5 sm:gap-2 sm:p-2">
      <CurrencyDisplay icon={BatteryCharging} label="Energy" value={balances.energy} />
      <CurrencyDisplay icon={CircleDot} label="Coins" value={balances.coins} />
      <CurrencyDisplay icon={Hexagon} label="Points" value={balances.points} />
      <CurrencyDisplay icon={Sparkles} label="XP" value={balances.xp} />
    </div>
  );
}
