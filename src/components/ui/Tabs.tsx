import type { ReactNode } from "react";
import Link from "next/link";

import { cn } from "@/lib/utils";

type Tab = {
  label: string;
  active?: boolean;
  href?: string;
};

export function Tabs({ tabs, children }: { tabs: Tab[]; children?: ReactNode }) {
  return (
    <div>
      <div className="flex w-full gap-1 overflow-x-auto rounded-lg border border-white/10 bg-black/35 p-1 shadow-inner shadow-black/30">
        {tabs.map((tab) => (
          tab.href ? (
            <Link
              className={cn(
                "inline-flex min-h-9 shrink-0 items-center rounded-md px-3 text-sm font-semibold text-zinc-400 transition hover:bg-white/[0.06] hover:text-white",
                tab.active && "bg-red-500 text-white shadow-[0_0_20px_rgba(239,68,68,0.28)] hover:bg-red-500",
              )}
              href={tab.href}
              key={tab.label}
            >
              {tab.label}
            </Link>
          ) : (
            <button
              className={cn(
                "min-h-9 shrink-0 cursor-not-allowed rounded-md px-3 text-sm font-semibold text-zinc-500 opacity-70",
                tab.active && "bg-red-500 text-white shadow-[0_0_20px_rgba(239,68,68,0.28)] hover:bg-red-500",
              )}
              disabled
              key={tab.label}
              title={`${tab.label} is coming soon.`}
              type="button"
            >
              {tab.label} · Coming soon
            </button>
          )
        ))}
      </div>
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}
