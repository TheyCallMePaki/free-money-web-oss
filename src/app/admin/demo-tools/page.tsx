import { BatteryCharging, CirclePlay, ClipboardList, Gift, RotateCcw, Sparkles, WalletCards } from "lucide-react";

import { runDemoToolAction } from "@/app/admin/actions";
import { Badge, Button, Card, PageHeader, SectionHeader } from "@/components/ui";
import { requireAdminWithAudit } from "@/lib/admin-auth";
import { areDemoToolsEnabled } from "@/lib/auth-config";

type DemoToolsPageProps = {
  searchParams?: Promise<{ message?: string }>;
};

const demoTools = [
  {
    description: "Debit current demo balances through ADMIN_ADJUSTMENT ledger entries.",
    icon: RotateCcw,
    label: "Reset demo user wallet",
    tool: "RESET_WALLET",
  },
  {
    description: "Credit 10 Bonus Energy for game start testing.",
    icon: BatteryCharging,
    label: "Give demo user 10 Bonus Energy",
    tool: "GIVE_ENERGY",
  },
  {
    description: "Credit 1000 Coins for game and cosmetic testing.",
    icon: WalletCards,
    label: "Give demo user 1000 Coins",
    tool: "GIVE_COINS",
  },
  {
    description: "Credit 500 Points for Campaign entry testing.",
    icon: Gift,
    label: "Give demo user 500 Points",
    tool: "GIVE_POINTS",
  },
  {
    description: "Credit 100 XP for progression testing.",
    icon: Sparkles,
    label: "Give demo user 100 XP",
    tool: "GIVE_XP",
  },
  {
    description: "Create or refresh a sample Daily Campaign.",
    icon: Gift,
    label: "Create sample daily Campaign",
    tool: "CREATE_DAILY_CAMPAIGN",
  },
  {
    description: "Create or refresh a sample Weekly Campaign.",
    icon: Gift,
    label: "Create sample weekly Campaign",
    tool: "CREATE_WEEKLY_CAMPAIGN",
  },
  {
    description: "Create or refresh a sample Monthly Campaign.",
    icon: Gift,
    label: "Create sample monthly Campaign",
    tool: "CREATE_MONTHLY_CAMPAIGN",
  },
  {
    description: "Create sample Daily and Weekly Missions.",
    icon: ClipboardList,
    label: "Create sample missions",
    tool: "CREATE_SAMPLE_MISSIONS",
  },
  {
    description: "Remove demo game session records.",
    icon: CirclePlay,
    label: "Clear demo game sessions",
    tool: "CLEAR_GAME_SESSIONS",
  },
  {
    description: "Remove demo Campaign entry records.",
    icon: Gift,
    label: "Clear demo Campaign entries",
    tool: "CLEAR_CAMPAIGN_ENTRIES",
  },
] as const;

export default async function DemoToolsPage({ searchParams }: DemoToolsPageProps) {
  await requireAdminWithAudit("ADMIN_ROUTE_ACCESS", {
    metadata: { path: "/admin/demo-tools" },
    resourceId: "/admin/demo-tools",
    resourceType: "page",
  });
  const params = (await searchParams) ?? {};

  const enabled = areDemoToolsEnabled();

  return (
    <div className="space-y-6">
      <PageHeader
        description="Production-safe Vercel testing controls for the approved demo user."
        title="Demo Tools"
      />

      {params.message ? (
        <Card className="border-red-400/20 bg-red-500/10 p-4">
          <p className="text-sm font-semibold text-red-100">{params.message}</p>
        </Card>
      ) : null}

      <Card glow>
        <SectionHeader
          action={<Badge tone={enabled ? "cyan" : "red"}>{enabled ? "Enabled" : "Blocked"}</Badge>}
          description="These actions require ENABLE_DEMO_LOGIN=true or DEMO_TOOLS_ENABLED=true."
          title="Vercel Demo Controls"
        />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {demoTools.map((tool) => {
            const Icon = tool.icon;

            return (
              <form action={runDemoToolAction} className="rounded-md border border-white/10 bg-white/[0.04] p-4" key={tool.tool}>
                <input name="tool" type="hidden" value={tool.tool} />
                <div className="flex items-start gap-3">
                  <div className="rounded-md border border-red-300/20 bg-red-500/10 p-2 text-red-100">
                    <Icon className="size-4" />
                  </div>
                  <div>
                    <h2 className="font-bold text-white">{tool.label}</h2>
                    <p className="mt-1 text-sm leading-6 text-zinc-400">{tool.description}</p>
                  </div>
                </div>
                <Button className="mt-4" disabled={!enabled} type="submit" variant="secondary">
                  Run
                </Button>
              </form>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
