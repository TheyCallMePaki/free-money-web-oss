"use client";

import { RotateCcw } from "lucide-react";

import { Button, Card, PageHeader } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Something interrupted the Arena. Your balances remain server-controlled and ledger-backed."
        title="Something Went Wrong"
      />
      <Card>
        <p className="text-sm text-zinc-400">Try again, or contact support if this keeps happening.</p>
        <Button className="mt-5" onClick={reset} type="button">
          <RotateCcw className="size-4" />
          Try Again
        </Button>
      </Card>
    </div>
  );
}
