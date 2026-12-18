import type { LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  value: string;
  detail?: string;
  icon?: LucideIcon;
  tone?: "red" | "cyan" | "violet" | "gold";
};

const tones = {
  red: "text-red-300 bg-red-500/10",
  cyan: "text-cyan-200 bg-cyan-400/10",
  violet: "text-violet-200 bg-violet-400/10",
  gold: "text-amber-200 bg-amber-300/10",
};

export function StatCard({ label, value, detail, icon: Icon, tone = "red" }: StatCardProps) {
  return (
    <Card className="min-h-32">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">{label}</p>
          <p className="mt-3 text-2xl font-bold tabular-nums text-white">{value}</p>
          {detail ? <p className="mt-2 text-sm text-zinc-400">{detail}</p> : null}
        </div>
        {Icon ? (
          <div className={cn("rounded-md p-2.5", tones[tone])}>
            <Icon className="size-5" />
          </div>
        ) : null}
      </div>
    </Card>
  );
}
