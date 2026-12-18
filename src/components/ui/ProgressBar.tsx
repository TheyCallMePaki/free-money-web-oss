import { cn } from "@/lib/utils";

type ProgressBarProps = {
  value: number;
  className?: string;
  tone?: "red" | "cyan" | "gold";
};

const tones = {
  red: "from-red-500 to-rose-300",
  cyan: "from-cyan-300 to-red-300",
  gold: "from-amber-300 to-red-300",
};

export function ProgressBar({ value, className, tone = "red" }: ProgressBarProps) {
  const safeValue = Math.max(0, Math.min(value, 100));

  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-white/10", className)}>
      <div
        className={cn("h-full rounded-full bg-gradient-to-r transition-[width] duration-700 ease-out", tones[tone])}
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}
