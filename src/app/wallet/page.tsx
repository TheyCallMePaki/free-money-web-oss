import { BatteryCharging, CircleDot, Hexagon, Sparkles } from "lucide-react";
import Link from "next/link";
import { CurrencyType } from "@prisma/client";
import type { LucideIcon } from "lucide-react";

import { Badge, Card, DataTable, EnergyBar, PageHeader, SectionHeader, StatCard } from "@/components/ui";
import { requireCurrentUser } from "@/lib/auth";
import { getWalletWithDailyEnergy } from "@/lib/daily-energy";
import { prisma } from "@/lib/prisma";
import { cn, formatNumber } from "@/lib/utils";

const currencyFilters = ["ALL", ...Object.values(CurrencyType)] as const;

type WalletPageProps = {
  searchParams?: Promise<{
    currency?: string;
  }>;
};

export default async function WalletPage({ searchParams }: WalletPageProps) {
  const user = await requireCurrentUser();
  const params = (await searchParams) ?? {};
  const selectedCurrency = isCurrencyType(params.currency) ? params.currency : null;
  const walletState = await getWalletWithDailyEnergy(user.id);
  const wallet = walletState.wallet;
  const ledgerEntries = await prisma.ledgerEntry.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    where: {
      userId: user.id,
      ...(selectedCurrency ? { currencyType: selectedCurrency } : {}),
    },
  });

  return (
    <div className="space-y-8">
      <PageHeader
        description="Energy, Energy Shards, Coins, Points, and XP are separate units with separate rules. Every wallet change is paired with a ledger entry in the same transaction."
        title="Wallet"
      />
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <WalletUnitCard
          detail="Used to play games."
          icon={BatteryCharging}
          label="Energy"
          tone="red"
          value={formatNumber(walletState.energy.currentEnergy)}
        />
        <WalletUnitCard
          detail="Refill Energy for more playtime."
          icon={BatteryCharging}
          label="Energy Shards"
          tone="cyan"
          value={formatNumber(wallet.energyShardBalance)}
        />
        <WalletUnitCard
          detail="Used for games and game features."
          icon={CircleDot}
          label="Coins"
          tone="cyan"
          value={formatNumber(wallet.coinBalance)}
        />
        <WalletUnitCard
          detail="Used for Campaign entries and reward actions."
          icon={Hexagon}
          label="Points"
          tone="violet"
          value={formatNumber(wallet.pointBalance)}
        />
        <WalletUnitCard
          detail={`Used for level and rank. Level ${wallet.level}`}
          icon={Sparkles}
          label="XP"
          tone="gold"
          value={formatNumber(wallet.xpBalance)}
        />
      </section>
      <Card>
        <SectionHeader
          description="Energy Shards are for gameplay time only. They only refill Energy and do not give Points, Coins, Campaign entries, or prize chances."
          title="Energy Status"
        />
        <EnergyBar
          baseEnergy={walletState.energy.baseEnergy}
          bonusEnergy={walletState.energy.bonusEnergy}
          currentEnergy={walletState.energy.currentEnergy}
          dailyFreeEnergy={walletState.energy.dailyFreeEnergy}
          energyShards={walletState.energy.energyShards}
          maxUsableEnergy={walletState.energy.maxUsableEnergy}
          nextResetAt={walletState.energy.nextResetAt}
          timezone={walletState.energy.timezone}
        />
      </Card>
      <Card>
        <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <SectionHeader description="Audit trail for Energy, Coins, Points, XP, and Energy Shards." title="Ledger History" />
          <div className="flex flex-wrap gap-2">
            {currencyFilters.map((currency) => {
              const active = currency === "ALL" ? !selectedCurrency : selectedCurrency === currency;
              const href = currency === "ALL" ? "/wallet" : `/wallet?currency=${currency}`;

              return (
                <Link
                  className={cn(
                    "rounded-md border border-white/10 px-3 py-2 text-xs font-semibold text-zinc-400 transition hover:border-red-400/50 hover:text-white",
                    active && "border-red-400/50 bg-red-500/10 text-red-100",
                  )}
                  href={href}
                  key={currency}
                >
                  {currencyLabel(currency)}
                </Link>
              );
            })}
          </div>
        </div>
        {ledgerEntries.length ? (
          <DataTable
            columns={["Reason", "Unit", "Delta", "Balance After", "Status", "Source", "Created"]}
            rows={ledgerEntries.map((entry) => [
              reasonLabel(entry.reason),
              currencyLabel(entry.currencyType),
              `${entry.direction === "CREDIT" ? "+" : "-"}${entry.amount}`,
              entry.balanceAfter,
              entry.status,
              entry.sourceType,
              formatLedgerDate(entry.createdAt),
            ])}
          />
        ) : (
          <div className="rounded-md border border-white/10 bg-white/[0.04] p-5">
            <Badge tone="neutral">No Entries</Badge>
            <p className="mt-3 text-sm text-zinc-400">No ledger entries match this filter yet.</p>
          </div>
        )}
      </Card>
    </div>
  );
}

function isCurrencyType(value: string | undefined): value is CurrencyType {
  return Boolean(value && Object.values(CurrencyType).includes(value as CurrencyType));
}

function WalletUnitCard({
  detail,
  icon,
  label,
  tone,
  value,
}: {
  detail: string;
  icon: LucideIcon;
  label: string;
  tone: "red" | "cyan" | "violet" | "gold";
  value: string;
}) {
  const borderByTone = {
    cyan: "border-cyan-300/20",
    gold: "border-amber-300/20",
    red: "border-red-400/20",
    violet: "border-violet-300/20",
  };

  return (
    <div className={cn("rounded-lg", borderByTone[tone])}>
      <StatCard detail={detail} icon={icon} label={label} tone={tone} value={value} />
    </div>
  );
}

function currencyLabel(value: CurrencyType | "ALL") {
  const labels: Record<CurrencyType | "ALL", string> = {
    ALL: "All",
    COIN: "Coins",
    ENERGY: "Energy",
    ENERGY_SHARD: "Energy Shards",
    POINT: "Points",
    XP: "XP",
  };

  return labels[value];
}

function reasonLabel(reason: string) {
  return reason
    .toLowerCase()
    .split("_")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

function formatLedgerDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
  }).format(date);
}
