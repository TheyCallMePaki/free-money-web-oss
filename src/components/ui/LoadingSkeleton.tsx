import { cn } from "@/lib/utils";

export function LoadingSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-gradient-to-r from-white/[0.06] via-white/[0.12] to-white/[0.06]",
        className,
      )}
    />
  );
}
