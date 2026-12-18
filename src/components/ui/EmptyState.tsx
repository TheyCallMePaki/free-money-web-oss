import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

type EmptyStateProps = {
  title: string;
  description: string;
  action?: string;
  actionHref?: string;
  icon?: LucideIcon;
};

export function EmptyState({ title, description, action, actionHref, icon: Icon }: EmptyStateProps) {
  return (
    <Card className="flex min-h-60 flex-col items-center justify-center overflow-hidden text-center">
      {Icon ? (
        <div className="relative rounded-lg border border-red-400/20 bg-red-500/10 p-3 text-red-200 shadow-[0_0_32px_rgba(239,68,68,0.18)]">
          <div className="absolute inset-0 animate-pulse rounded-lg bg-red-400/10" />
          <Icon className="size-6" />
        </div>
      ) : null}
      <h3 className="mt-4 text-lg font-bold text-white">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-zinc-400">{description}</p>
      {action && actionHref ? (
        <Link href={actionHref}>
          <Button className="mt-5">{action}</Button>
        </Link>
      ) : action ? (
        <Button className="mt-5">{action}</Button>
      ) : null}
    </Card>
  );
}
