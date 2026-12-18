import Link from "next/link";
import { BatteryCharging, CircleDot, Flame, Play, Sparkles } from "lucide-react";

import { startGameSessionAction } from "@/app/games/actions";
import {
  CoinsRewardPreview,
  DiamondGridStartForm,
  EnergyCostBadge,
  LowEnergyState,
  XPRewardPreview,
} from "@/components/games";
import { Badge, Button, Card, EmptyState, PageHeader, SectionHeader, Tabs } from "@/components/ui";
import { isAdminUnlimitedAccessEnabled } from "@/lib/auth-config";
import { getCurrentUser } from "@/lib/auth";
import { getWalletWithDailyEnergy } from "@/lib/daily-energy";
import { gameCatalog, resolveGameAvailability } from "@/lib/game-rules";
import { prisma } from "@/lib/prisma";
import { getTotalEnergy } from "@/lib/wallet";
import { formatNumber } from "@/lib/utils";

type GamesPageProps = {
  searchParams?: Promise<{
    message?: string;
    tab?: string;
  }>;
};

export default async function GamesPage({ searchParams }: GamesPageProps) {
  const params = (await searchParams) ?? {};
  const activeTab = isGameTab(params.tab) ? params.tab : "all";
  const user = await getCurrentUser();
  const walletState = user ? await getWalletWithDailyEnergy(user.id) : null;
  const wallet = walletState?.wallet ?? user?.wallet ?? null;
  const seededGames = await prisma.game.findMany({
    orderBy: { createdAt: "asc" },
    where: {
      slug: { in: gameCatalog.map((game) => game.slug) },
    },
  });
  const games = gameCatalog.map((game) => ({
    ...game,
    db: seededGames.find((seededGame) => seededGame.slug === game.slug) ?? null,
    availability: resolveGameAvailability(
      game.slug,
      seededGames.find((seededGame) => seededGame.slug === game.slug)?.status,
    ),
  })).filter((game) => {
    if (activeTab === "ready") {
      return game.availability.isPlayable;
    }

    if (activeTab === "preview") {
      return !game.availability.isPlayable;
    }

    return true;
  });
  const currentEnergy = wallet ? getTotalEnergy(wallet) : 0;
  const hasEnergy = currentEnergy > 0;
  const adminUnlimitedAccess = Boolean(user?.role === "ADMIN" && isAdminUnlimitedAccessEnabled());
  const lowEnergy = Boolean(user && wallet && currentEnergy <= 1);

  return (
    <div className="space-y-8">
      <PageHeader
        description="Spend Energy on short skill-first sessions. Gameplay rewards Coins and XP, while Points stay reserved for missions and Campaign entries."
        title="Games"
      />

      {params.message ? (
        <Card className="border-red-400/20 bg-red-500/10 p-4">
          <p className="text-sm font-semibold text-red-100">{params.message}</p>
        </Card>
      ) : null}

      {lowEnergy && wallet ? (
        <LowEnergyState
          currentEnergy={currentEnergy}
          energyShards={wallet.energyShardBalance}
          nextResetAt={walletState?.energy.nextResetAt.toISOString()}
          shardsPerEnergy={walletState?.energy.energyShardsPerEnergy ?? 3}
          timezone={walletState?.energy.timezone}
        />
      ) : null}

      {user && walletState ? (
        <Card glow className="p-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex flex-wrap gap-2">
                <Badge tone={hasEnergy ? "red" : "neutral"}>Arena Energy</Badge>
                {adminUnlimitedAccess ? <Badge tone="cyan">Admin Test Mode</Badge> : null}
              </div>
              <p className="mt-2 text-2xl font-black text-white">
                {walletState.energy.currentEnergy} Energy ready
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                Daily {walletState.energy.baseEnergy}/{walletState.energy.dailyFreeEnergy} · Bonus {walletState.energy.bonusEnergy}
              </p>
              {adminUnlimitedAccess ? (
                <p className="mt-2 text-xs font-semibold text-cyan-100">
                  Unlimited admin access is active. Actions are logged.
                </p>
              ) : null}
            </div>
            <div className="grid gap-2 text-sm sm:grid-cols-3">
              <RewardStat icon={BatteryCharging} label="Cost" value="Shown per game" />
              <RewardStat icon={CircleDot} label="Rewards" value="Coins" />
              <RewardStat icon={Sparkles} label="Progress" value="XP" />
            </div>
          </div>
        </Card>
      ) : null}

      <Tabs
        tabs={[
          { active: activeTab === "all", href: "/games?tab=all", label: "All" },
          { active: activeTab === "ready", href: "/games?tab=ready", label: "Ready" },
          { active: activeTab === "preview", href: "/games?tab=preview", label: "Preview" },
        ]}
      />
      <section>
        <SectionHeader description="Each session costs 1 Energy and rewards Coins plus XP after server validation." title="Game Rooms" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {games.map((game) => {
            const isActive = game.availability.isPlayable;

            return (
            <Card className="overflow-hidden p-0" glow={Boolean(user && hasEnergy && isActive)} id={game.slug} key={game.slug}>
              <div className={`relative h-32 bg-gradient-to-br ${game.accent}`}>
                <div className="absolute inset-x-5 bottom-4 flex items-center justify-between">
                  <EnergyCostBadge cost={game.energyCost} />
                  <Flame className="size-6 text-red-100/70" />
                </div>
              </div>
              <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black text-white">{game.title}</h2>
                  <p className="mt-2 text-sm text-zinc-400">{game.description}</p>
                </div>
                <Badge tone={isActive ? "red" : "neutral"}>
                  {isActive ? "Ready" : "Preview"}
                </Badge>
              </div>
              <div className="mt-5 grid gap-2 text-sm text-zinc-400 sm:grid-cols-3">
                <RewardStat icon={BatteryCharging} label="Cost" value={`${game.energyCost} Energy`} />
                {game.maxCoinReward > 0 ? (
                  <>
                    <CoinsRewardPreview max={game.maxCoinReward} />
                    <XPRewardPreview max={game.maxXpReward} />
                  </>
                ) : (
                  <>
                    <RewardStat icon={CircleDot} label="Coins" value="Planned" />
                    <RewardStat icon={Sparkles} label="XP" value="Planned" />
                  </>
                )}
              </div>
              <div className="mt-5">
                <GameAction
                  active={isActive}
                  adminUnlimitedAccess={adminUnlimitedAccess}
                  gameSlug={game.slug}
                  hasEnergy={hasEnergy}
                  signedIn={Boolean(user)}
                />
              </div>
              </div>
            </Card>
            );
          })}
        </div>
        {!games.length ? (
          <EmptyState
            description="No Challenges match this filter yet."
            icon={Play}
            title="No Challenges Here"
          />
        ) : null}
      </section>
      <EmptyState
        description="More Challenges can be activated when balancing, protection checks, and admin controls are ready."
        icon={Play}
        title="More Challenges Coming"
      />
    </div>
  );
}

function GameAction({
  active,
  adminUnlimitedAccess,
  gameSlug,
  hasEnergy,
  signedIn,
}: {
  active: boolean;
  adminUnlimitedAccess: boolean;
  gameSlug: string;
  hasEnergy: boolean;
  signedIn: boolean;
}) {
  if (gameSlug === "diamond-grid") {
    return (
      <DiamondGridStartForm
        active={active}
        adminUnlimitedAccess={adminUnlimitedAccess}
        hasEnergy={hasEnergy}
        signedIn={signedIn}
      />
    );
  }

  if (!active) {
    return (
      <Button className="w-full" disabled title="This Challenge is coming soon." type="button" variant="secondary">
        <Sparkles className="size-4" />
        Coming Soon
      </Button>
    );
  }

  if (!signedIn) {
    return (
      <Link href="/login">
        <Button className="w-full" variant="secondary">
          Login to Play
        </Button>
      </Link>
    );
  }

  if (!hasEnergy && !adminUnlimitedAccess) {
    return (
      <Link href="/store/energy">
        <Button className="w-full" sound="energyRefill" variant="secondary">
          <BatteryCharging className="size-4" />
          More Playtime
        </Button>
      </Link>
    );
  }

  return (
    <form action={startGameSessionAction} className="space-y-2">
      <input name="gameSlug" type="hidden" value={gameSlug} />
      {adminUnlimitedAccess && !hasEnergy ? (
        <p className="rounded-md border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 text-xs font-semibold text-cyan-100">
          Admin test play: Energy bypass logged.
        </p>
      ) : null}
      <Button className="w-full" sound={["energy", "gameStart"]} type="submit">
        <Play className="size-4" />
        Play
      </Button>
    </form>
  );
}

function isGameTab(value: string | undefined): value is "all" | "ready" | "preview" {
  return value === "all" || value === "ready" || value === "preview";
}

function RewardStat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof BatteryCharging;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-md border border-white/10 bg-white/[0.04] p-3">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-zinc-500">
        <Icon className="size-3.5 text-red-300" />
        {label}
      </div>
      <p className="mt-2 text-sm font-black text-white">{formatNumberString(value)}</p>
    </div>
  );
}

function formatNumberString(value: string) {
  const numeric = Number(value);

  return Number.isFinite(numeric) ? formatNumber(numeric) : value;
}
