import { BatteryCharging, CheckCircle2, Clock3, Package, ShieldCheck, XCircle, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { mockEnergyPurchaseAction } from "@/app/store/energy/actions";
import { ComingSoonButton } from "@/components/store/ComingSoonButton";
import { Badge, Button, Card, DataTable, PageHeader, ProgressBar, SectionHeader, StatCard } from "@/components/ui";
import { requireCurrentUser } from "@/lib/auth";
import { getWalletWithDailyEnergy } from "@/lib/daily-energy";
import { energyStoreService } from "@/lib/energy-store";
import { prisma } from "@/lib/prisma";
import { formatNumber } from "@/lib/utils";

type EnergyStorePageProps = {
  searchParams?: Promise<{
    message?: string;
  }>;
};

export default async function EnergyStorePage({ searchParams }: EnergyStorePageProps) {
  const user = await requireCurrentUser();
  const params = (await searchParams) ?? {};
  const walletState = await getWalletWithDailyEnergy(user.id);
  const storeState = await energyStoreService.getStoreState();
  const history = await prisma.energyPurchase.findMany({
    include: { pack: true },
    orderBy: { createdAt: "desc" },
    take: 12,
    where: { userId: user.id },
  });
  const shardsPerEnergy = storeState.settings.energyShardsPerEnergy;
  const shardRemainder = walletState.wallet.energyShardBalance % shardsPerEnergy;
  const shardProgress = (shardRemainder / shardsPerEnergy) * 100;

  return (
    <div className="space-y-8">
      <PageHeader
        description="Refill Energy with Energy Shards. Energy lets you start more games, and Energy Shards are for gameplay time only."
        title="Need more playtime?"
      />

      {params.message ? (
        <Card className="border-red-400/20 bg-red-500/10 p-4">
          <p className="text-sm font-semibold text-red-100">{params.message}</p>
        </Card>
      ) : null}

      <section className="grid gap-4 md:grid-cols-3">
        <StatCard
          detail="Energy lets you start more games."
          icon={Zap}
          label="Current Energy"
          tone="red"
          value={formatNumber(walletState.energy.currentEnergy)}
        />
        <StatCard
          detail="Energy Shards are for gameplay time only."
          icon={BatteryCharging}
          label="Energy Shards"
          tone="cyan"
          value={formatNumber(walletState.wallet.energyShardBalance)}
        />
        <StatCard
          detail={`${shardsPerEnergy} Energy Shards = 1 Energy`}
          icon={Clock3}
          label="Next Refill"
          tone="gold"
          value={`${shardRemainder}/${shardsPerEnergy}`}
        />
      </section>

      <Card glow>
        <SectionHeader
          action={<Badge tone={storeState.canMockPurchase ? "cyan" : "neutral"}>{storeState.canMockPurchase ? "Development Mock" : "Coming Soon"}</Badge>}
          description="Refill Energy with Energy Shards. Energy Shards are only used to refill Energy and play more games."
          title="Energy Shard Store"
        />
        <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
          <div className="rounded-md border border-white/10 bg-white/[0.04] p-5">
            <Badge tone="cyan">More Playtime</Badge>
            <h2 className="mt-4 text-2xl font-black text-white">Energy Shards are for gameplay time only.</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">
              Energy lets you start more games. Refill Energy with Energy Shards.
            </p>
            <div className="mt-5 rounded-md border border-white/10 bg-black/25 p-4">
              <p className="text-sm font-semibold text-zinc-300">Progress toward next Energy</p>
              <div className="mt-4 flex items-end justify-between gap-4">
                <div>
                  <p className="text-4xl font-black text-white">{shardRemainder}</p>
                  <p className="text-sm text-zinc-500">of {shardsPerEnergy} Energy Shards</p>
                </div>
                <Badge tone={shardRemainder === 0 && walletState.wallet.energyShardBalance > 0 ? "cyan" : "neutral"}>
                  {Math.floor(walletState.wallet.energyShardBalance / shardsPerEnergy)} refill ready
                </Badge>
              </div>
              <ProgressBar className="mt-5" tone="cyan" value={shardProgress} />
            </div>
            <div className="mt-5 grid gap-2">
              <ShardRule icon={CheckCircle2} text="Energy Shards only refill Energy." tone="cyan" />
              <ShardRule icon={XCircle} text="Energy Shards do not give Points." />
              <ShardRule icon={XCircle} text="Energy Shards do not give Coins." />
              <ShardRule icon={XCircle} text="Energy Shards do not give campaign entries." />
              <ShardRule icon={XCircle} text="Energy Shards do not give prize chances." />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {storeState.packs.map((pack) => (
              <div className="flex flex-col rounded-md border border-white/10 bg-black/25 p-4 game-card-hover" key={pack.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex size-11 items-center justify-center rounded-md bg-red-500/10 text-red-100">
                    <Package className="size-5" />
                  </div>
                  <Badge tone={pack.enabled && storeState.canMockPurchase ? "cyan" : "neutral"}>
                    {pack.enabled && storeState.canMockPurchase ? "Mock" : "Soon"}
                  </Badge>
                </div>
                <h3 className="mt-4 text-lg font-black text-white">{pack.title}</h3>
                <p className="mt-1 text-sm text-zinc-400">{pack.description}</p>
                <div className="mt-4 rounded-md bg-white/[0.04] p-3">
                  <p className="text-2xl font-black text-white">{formatNumber(pack.shardAmount)}</p>
                  <p className="text-xs font-semibold text-cyan-200">Energy Shards</p>
                  <p className="mt-1 text-xs text-zinc-500">Refills {pack.shardAmount / shardsPerEnergy} Energy</p>
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-md border border-cyan-300/15 bg-cyan-400/[0.06] px-3 py-2 text-xs font-semibold text-cyan-100">
                  <ShieldCheck className="size-3.5" />
                  More Playtime only
                </div>
                <p className="mt-3 text-sm font-semibold text-zinc-300">{pack.pricePlaceholder}</p>
                <div className="mt-auto pt-4">
                  {storeState.canMockPurchase && pack.enabled ? (
                    <form action={mockEnergyPurchaseAction}>
                      <input name="packId" type="hidden" value={pack.id} />
                      <Button className="w-full" type="submit">
                        Development Mock
                      </Button>
                    </form>
                  ) : (
                    <ComingSoonButton />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        <SectionHeader
          description="Energy Shard records appear here. Completed records credit Energy Shards only."
          title="Purchase History"
        />
        {history.length ? (
          <DataTable
            columns={["Pack", "Shards", "Status", "Provider", "Created"]}
            rows={history.map((purchase) => [
              purchase.pack.title,
              purchase.shardAmount,
              purchase.status,
              purchase.provider,
              formatDate(purchase.createdAt),
            ])}
          />
        ) : (
          <div className="rounded-md border border-white/10 bg-white/[0.04] p-5">
            <Badge tone="neutral">No Records</Badge>
            <p className="mt-3 text-sm text-zinc-400">No Energy Shard records yet.</p>
          </div>
        )}
      </Card>
    </div>
  );
}

function ShardRule({ icon: Icon, text, tone = "red" }: { icon: LucideIcon; text: string; tone?: "red" | "cyan" }) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-white/10 bg-black/25 px-3 py-2 text-sm text-zinc-300">
      <Icon className={tone === "cyan" ? "size-4 shrink-0 text-cyan-200" : "size-4 shrink-0 text-red-200"} />
      <span>{text}</span>
    </div>
  );
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
  }).format(date);
}
