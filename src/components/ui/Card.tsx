import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

type CardProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  glow?: boolean;
};

export function Card({ children, className, glow = false, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "group/card rounded-lg border border-white/10 bg-[linear-gradient(145deg,rgba(24,24,27,0.84),rgba(9,9,11,0.78))] p-5 shadow-2xl shadow-black/25 backdrop-blur-xl transition duration-200 ease-out hover:border-white/15 hover:bg-zinc-950/80",
        glow && "border-red-400/20 shadow-[0_0_48px_rgba(239,68,68,0.18)] hover:shadow-[0_0_60px_rgba(239,68,68,0.24)]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
