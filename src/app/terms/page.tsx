import type { Metadata } from "next";

import { Badge, Card, PageHeader, SectionHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Terms",
};

const terms = [
  "Points have no cash value.",
  "Coins have no cash value.",
  "Energy Shards are for playtime only.",
  "Energy Shards only refill Energy.",
  "Energy Shards do not give Points, Coins, Campaign entries, or prize chances.",
  "No withdrawals are supported.",
  "No deposits for prizes are supported.",
  "Campaign prizes are fixed before entry begins.",
  "Fraud, abuse, duplicate accounts, automation, or policy violations can disqualify users.",
  "One account per user.",
  "Server-side validation, ledgers, rate limits, and review tools are used to protect Campaign and Reward integrity.",
];

export default function TermsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        description="Plain-language launch terms for safe play, Campaign entries, Rewards, and account integrity."
        title="Terms"
      />
      <Card glow>
        <SectionHeader action={<Badge tone="red">Launch Baseline</Badge>} title="Platform Rules" />
        <div className="grid gap-3">
          {terms.map((term) => (
            <div className="rounded-md border border-white/10 bg-white/[0.04] p-4 text-sm text-zinc-300" key={term}>
              {term}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
