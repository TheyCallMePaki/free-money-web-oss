import { Clock3 } from "lucide-react";

export function Countdown({ label, value }: { label: string; value: string }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-md border border-red-400/25 bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-100 shadow-[0_0_24px_rgba(239,68,68,0.16)]">
      <Clock3 className="size-4" />
      <span className="text-zinc-400">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
