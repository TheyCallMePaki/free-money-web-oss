import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  children: ReactNode;
  tone?: "red" | "neutral" | "cyan" | "gold";
};

const tones = {
  red: "border-red-400/30 bg-red-500/10 text-red-200",
  neutral: "border-white/10 bg-white/[0.06] text-zinc-300",
  cyan: "border-cyan-300/20 bg-cyan-300/10 text-cyan-100",
  gold: "border-amber-300/30 bg-amber-300/10 text-amber-100",
};

export function Badge({ children, tone = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold",
        tones[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
