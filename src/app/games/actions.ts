"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { isAdminUnlimitedAccessEnabled } from "@/lib/auth-config";
import { requireCurrentUser } from "@/lib/auth";
import { completeGameSession, revealDiamondGridTile, startGameSession } from "@/lib/game-engine";
import { isGameSlug, type GameMetadata } from "@/lib/game-rules";

export async function startGameSessionAction(formData: FormData) {
  const user = await requireCurrentUser();
  const gameSlug = String(formData.get("gameSlug") ?? "");
  let redirectPath = "/games?message=Game%20session%20could%20not%20be%20started.";

  if (!isGameSlug(gameSlug)) {
    redirect("/games?message=Game%20is%20not%20available.");
  }

  try {
    const session = await startGameSession(user.id, gameSlug, {
      allowAdminUnlimitedAccess: user.role === "ADMIN" && isAdminUnlimitedAccessEnabled(),
      diamondGrid:
        gameSlug === "diamond-grid"
          ? {
              bombCount: Number(formData.get("bombCount")),
              gridSize: Number(formData.get("gridSize")),
            }
          : undefined,
    });

    revalidatePath("/games");
    revalidatePath("/wallet");
    redirectPath = `/games/${gameSlug}?sessionId=${session.id}`;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Game session could not be started.";

    redirectPath = `/games?message=${encodeURIComponent(message)}`;
  }

  redirect(redirectPath);
}

export async function completeGameSessionAction(
  sessionId: string,
  score: number,
  metadata: GameMetadata,
) {
  const user = await requireCurrentUser();

  try {
    const result = await completeGameSession(user.id, sessionId, score, metadata);

    revalidatePath("/games");
    revalidatePath("/wallet");

    return {
      leveledUp: result.leveledUp,
      ok: true as const,
      postGame: result.postGame,
      reward: result.reward,
      score: result.session.score ?? score,
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Game session could not be completed.",
      ok: false as const,
    };
  }
}

export async function revealDiamondGridTileAction(sessionId: string, tileIndex: number) {
  const user = await requireCurrentUser();

  try {
    const result = await revealDiamondGridTile(user.id, sessionId, tileIndex);

    return {
      ok: true as const,
      result,
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Tile could not be revealed.",
      ok: false as const,
    };
  }
}
