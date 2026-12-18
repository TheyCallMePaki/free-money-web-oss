import type { LucideIcon } from "lucide-react";

import { AnimatedCounter } from "@/components/ui/AnimatedCounter";

export function CurrencyDisplay({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
}) {
  return (
    <div className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md bg-white/[0.06] px-2 text-sm sm:gap-2 sm:px-3">
      <Icon className="size-4 text-red-300" />
      <span className="font-semibold text-white">
        <AnimatedCounter value={value} />
      </span>
      <span className="hidden text-zinc-500 md:inline">{label}</span>
    </div>
  );
}
