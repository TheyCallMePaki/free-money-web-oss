import type { Metadata } from "next";
import { HeartHandshake } from "lucide-react";

import { Badge, Card, PageHeader, SectionHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Responsible Play / Fair Use",
};

export default function FairUsePage() {
  return (
    <div className="space-y-8">
      <PageHeader
        description="Guidelines for healthy play, fair Campaign participation, and abuse prevention."
        title="Responsible Play / Fair Use"
      />
      <Card glow>
        <SectionHeader action={<Badge tone="cyan">Fair Arena</Badge>} title="Play Guidelines" />
        <div className="grid gap-4 md:grid-cols-2">
          {[
            "Take breaks and use Energy limits as a natural session boundary.",
            "Use one account and keep referral activity authentic.",
            "Do not automate game sessions, Mission claims, or Campaign entries.",
            "Respect review decisions when fraud or abuse signals need investigation.",
          ].map((item) => (
            <div className="rounded-md border border-white/10 bg-white/[0.04] p-4 text-sm text-zinc-300" key={item}>
              <HeartHandshake className="mb-3 size-5 text-red-200" />
              {item}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
