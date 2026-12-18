import Link from "next/link";
import { notFound } from "next/navigation";
import { BatteryCharging, CircleDot, Play, Sparkles } from "lucide-react";

import { startGameSessionAction } from "@/app/games/actions";
import {
  CoinsRewardPreview,
  DiamondGridStartForm,
  EnergyCostBadge,
  LowEnergyState,
  XPRewardPreview,
} from "@/components/games";
import { Badge, Button, Card, PageHeader, SectionHeader } from "@/components/ui";
import { isAdminUnlimitedAccessEnabled } from "@/lib/auth-config";
import { getCurrentUser } from "@/lib/auth";
import { getWalletWithDailyEnergy } from "@/lib/daily-energy";
import { getGameDefinition, isGameSlug, resolveGameAvailability } from "@/lib/game-rules";
import { prisma } from "@/lib/prisma";
import { getTotalEnergy } from "@/lib/wallet";
import { GamePlayRoute } from "./GamePlayRoute";

type GameRouteProps = {
  params: Promise<{
    slug: string;
  }>;
  searchParams?: Promise<{
    sessionId?: string;
  }>;
};

export default async function GameRoute({ params, searchParams }: GameRouteProps) {
  const { slug } = await params;
  const query = (await searchParams) ?? {};

  if (query.sessionId) {
    return <GamePlayRoute sessionId={query.sessionId} slug={slug} />;
  }

  if (!isGameSlug(slug)) {
    notFound();
  }

  const user = await getCurrentUser();
  const game = getGameDefinition(slug);
  const dbGame = await prisma.game.findUnique({ where: { slug } });
  const availability = resolveGameAvailability(slug, dbGame?.status);
  const walletState = user ? await getWalletWithDailyEnergy(user.id) : null;
  const wallet = walletState?.wallet ?? user?.wallet ?? null;
  const currentEnergy = wallet ? getTotalEnergy(wallet) : 0;
  const hasEnergy = currentEnergy > 0;
  const adminUnlimitedAccess = Boolean(user?.role === "ADMIN" && isAdminUnlimitedAccessEnabled());

  if (!game) {
    notFound();
  }

  return (
    <div className="space-y-8">
      <PageHeader
        description={game.description}
        title={game.title}
      />

      {user && walletState && currentEnergy <= 1 ? (
        <LowEnergyState
          currentEnergy={currentEnergy}
          energyShards={walletState.wallet.energyShardBalance}
          nextResetAt={walletState.energy.nextResetAt.toISOString()}
          shardsPerEnergy={walletState.energy.energyShardsPerEnergy}
          timezone={walletState.energy.timezone}
        />
      ) : null}

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card glow={availability.isPlayable} className="overflow-hidden p-0">
          <div className={`relative h-48 bg-gradient-to-br ${game.accent}`}>
            <div className="absolute inset-x-5 bottom-5 flex items-center justify-between">
              <EnergyCostBadge cost={game.energyCost} />
              <Badge tone={availability.isPlayable ? "red" : "neutral"}>
                {availability.isPlayable ? "Ready" : "Preview"}
              </Badge>
            </div>
          </div>
          <div className="p-5">
            <SectionHeader
              description="Each active session spends Energy before server validation records Coins and XP rewards."
              title="Start Challenge"
            />
            <div className="mt-4 grid gap-2 text-sm text-zinc-400 sm:grid-cols-3">
              <GameRouteStat icon="energy" label="Cost" value={`${game.energyCost} Energy`} />
              {game.maxCoinReward > 0 ? (
                <>
                  <CoinsRewardPreview max={game.maxCoinReward} />
                  <XPRewardPreview max={game.maxXpReward} />
                </>
              ) : (
                <>
                  <GameRouteStat icon="coins" label="Coins" value="Planned" />
                  <GameRouteStat icon="xp" label="XP" value="Planned" />
                </>
              )}
            </div>
          </div>
        </Card>

        <Card>
          <GameRouteAction
            active={availability.isPlayable}
            adminUnlimitedAccess={adminUnlimitedAccess}
            gameSlug={slug}
            hasEnergy={hasEnergy}
            signedIn={Boolean(user)}
          />
          <Link className="mt-3 block" href="/games">
            <Button className="w-full" variant="secondary">
              Back to Games
            </Button>
          </Link>
        </Card>
      </section>
    </div>
  );
}

function GameRouteAction({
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

function GameRouteStat({
  icon,
  label,
  value,
}: {
  icon: "coins" | "energy" | "xp";
  label: string;
  value: string;
}) {
  const Icon = icon === "energy" ? BatteryCharging : icon === "coins" ? CircleDot : Sparkles;

  return (
    <div className="rounded-md border border-white/10 bg-white/[0.04] p-3">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-zinc-500">
        <Icon className="size-3.5 text-red-300" />
        {label}
      </div>
      <div className="mt-2 text-lg font-black tabular-nums text-white">{value}</div>
    </div>
  );
}
