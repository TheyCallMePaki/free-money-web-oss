import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";

import { Card, EmptyState, PageHeader, SectionHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Privacy",
};

export default function PrivacyPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        description="Placeholder privacy overview for launch preparation. Replace with reviewed policy text before public release."
        title="Privacy"
      />
      <Card>
        <SectionHeader title="Data Basics" />
        <div className="grid gap-3 md:grid-cols-3">
          {[
            "Phone-based login and session data support account access.",
            "Wallet, Mission, Campaign, and ledger data support platform integrity.",
            "Device, IP, and activity signals may be used for abuse prevention.",
          ].map((item) => (
            <div className="rounded-md border border-white/10 bg-white/[0.04] p-4 text-sm text-zinc-300" key={item}>
              {item}
            </div>
          ))}
        </div>
      </Card>
      <EmptyState
        description="A reviewed privacy policy should be added before wider launch."
        icon={ShieldCheck}
        title="Policy Placeholder"
      />
    </div>
  );
}
