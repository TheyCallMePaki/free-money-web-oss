import { notFound, redirect } from "next/navigation";

import { PlayableGame } from "@/components/games/PlayableGame";
import { GameOverState } from "@/components/games";
import { PageHeader } from "@/components/ui";
import { requireCurrentUser } from "@/lib/auth";
import { getEconomySettings } from "@/lib/economy-config";
import { isDiamondGridSessionConfig, isGameSlug, type DiamondGridSessionConfig } from "@/lib/game-rules";
import { prisma } from "@/lib/prisma";
import { getTotalEnergy } from "@/lib/wallet";

export async function GamePlayRoute({
  sessionId,
  slug,
}: {
  sessionId?: string;
  slug: string;
}) {
  const user = await requireCurrentUser();

  if (!isGameSlug(slug) || !sessionId) {
    notFound();
  }

  const session = await prisma.gameSession.findUnique({
    include: {
      game: true,
      user: {
        include: { wallet: true },
      },
    },
    where: { id: sessionId },
  });

  if (!session || session.game.slug !== slug) {
    notFound();
  }

  if (session.userId !== user.id) {
    redirect("/games?message=Game%20session%20does%20not%20belong%20to%20this%20user.");
  }

  if (!session.user.wallet) {
    redirect("/games?message=Wallet%20does%20not%20exist%20for%20user.");
  }

  if (session.status !== "STARTED") {
    return (
      <div className="space-y-6">
        <PageHeader
          description="This session has already been recorded. Start a new one when you are ready."
          title={session.game.title}
        />
        <GameOverState
          description={`Reward recorded: +${session.coinDelta} Coins and +${session.xpEarned} XP.`}
          score={session.score ?? 0}
        />
      </div>
    );
  }

  const settings = await getEconomySettings(prisma);
  const diamondGridConfig =
    slug === "diamond-grid" && isSessionMetadataObject(session.metadata) && isDiamondGridSessionConfig(session.metadata.diamondGrid)
      ? session.metadata.diamondGrid
      : null;

  if (slug === "diamond-grid" && !diamondGridConfig) {
    redirect("/games?message=Diamond%20Grid%20session%20settings%20are%20invalid.");
  }

  return (
    <PlayableGame
      diamondGridConfig={diamondGridConfig ? redactDiamondGridConfig(diamondGridConfig) : null}
      gameSlug={slug}
      isAdminTest={isAdminTestSession(session.metadata)}
      shardsPerEnergy={settings.energyShardsPerEnergy}
      sessionId={session.id}
      startedAt={session.startedAt.toISOString()}
      wallet={{
        coins: session.user.wallet.coinBalance,
        energy: getTotalEnergy(session.user.wallet),
        energyShards: session.user.wallet.energyShardBalance,
        xp: session.user.wallet.xpBalance,
      }}
    />
  );
}

function isSessionMetadataObject(value: unknown): value is { diamondGrid?: unknown } {
  return Boolean(value && typeof value === "object");
}

function isAdminTestSession(value: unknown) {
  const data = value as Record<string, unknown> | null;

  return Boolean(data && typeof data === "object" && data.adminTest === true);
}

function redactDiamondGridConfig(config: DiamondGridSessionConfig): Omit<DiamondGridSessionConfig, "bombIndexes"> {
  return {
    bombCount: config.bombCount,
    gridSize: config.gridSize,
    safeTileCount: config.safeTileCount,
    totalTiles: config.totalTiles,
  };
}
