import type { Metadata } from "next";
import { Mail, MessageCircle } from "lucide-react";

import { Badge, Card, PageHeader, SectionHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Support",
};

export default function SupportPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        description="Contact and support placeholder for account, Mission, Campaign, and Reward questions."
        title="Support"
      />
      <Card glow>
        <SectionHeader action={<Badge tone="red">Launch Contact</Badge>} title="Contact" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-md border border-white/10 bg-white/[0.04] p-4">
            <Mail className="size-5 text-red-200" />
            <h2 className="mt-3 font-bold text-white">Email</h2>
            <p className="mt-2 text-sm text-zinc-400">support@example.com</p>
          </div>
          <div className="rounded-md border border-white/10 bg-white/[0.04] p-4">
            <MessageCircle className="size-5 text-red-200" />
            <h2 className="mt-3 font-bold text-white">Response Notes</h2>
            <p className="mt-2 text-sm text-zinc-400">Include your username, Campaign or Mission name, and a short description.</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
