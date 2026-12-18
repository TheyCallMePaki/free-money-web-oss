import {
  CurrencyType,
  FraudSeverity,
  GameSessionStatus,
  GameStatus,
  LedgerDirection,
  Prisma,
  UserRole,
  type PrismaClient,
} from "@prisma/client";
import { randomInt } from "node:crypto";

import {
  calculateGameReward as calculateRewardFromRules,
  getDefaultDiamondGridSettings,
  getGameDefinition,
  isCorePlayableGameSlug,
  isDiamondGridSessionConfig,
  validateDiamondGridSettings,
  validateGameScore as validateScoreFromRules,
  type DiamondGridMetadata,
  type DiamondGridSessionConfig,
  type GameMetadata,
} from "@/lib/game-rules";
import { logAdminAction } from "@/lib/admin-audit";
import { isAdminUnlimitedAccessEnabled } from "@/lib/auth-config";
import { getEconomySettings, pickGameReward } from "@/lib/economy-config";
import { prisma } from "@/lib/prisma";
import { retentionService, type GameMissionFacts } from "@/lib/retention";
import { getTotalEnergy, WalletService } from "@/lib/wallet";

type GameEngineDb = Pick<PrismaClient, "$transaction">;
type GameEngineTx = Prisma.TransactionClient;
type StartGameSessionOptions = {
  allowAdminUnlimitedAccess?: boolean;
  diamondGrid?: {
    bombCount: number;
    gridSize: number;
  };
};
type DiamondGridRunState = {
  endedBy: DiamondGridMetadata["endedBy"] | null;
  revealedTiles: number[];
};

const walletService = new WalletService(prisma);

export class GameEngineService {
  constructor(private readonly db: GameEngineDb = prisma) {}

  async startGameSession(userId: string, gameSlug: string, now = new Date(), options: StartGameSessionOptions = {}) {
    return this.db.$transaction(
      async (tx) => {
        const definition = getGameDefinition(gameSlug);

        if (!definition) {
          throw new Error("Game is not available.");
        }

        const game =
          (await tx.game.findUnique({ where: { slug: gameSlug } })) ??
          (isCorePlayableGameSlug(gameSlug) && "create" in tx.game
            ? await tx.game.create({
                data: {
                  description: definition.description,
                  energyCost: definition.energyCost,
                  minLevel: definition.minLevel,
                  slug: definition.slug,
                  status: GameStatus.ACTIVE,
                  title: definition.title,
                },
              })
            : null);

        if (!game || game.status !== GameStatus.ACTIVE) {
          throw new Error("Game is not available.");
        }

        if (!Number.isInteger(game.energyCost) || game.energyCost <= 0) {
          throw new Error("Game Energy cost is misconfigured.");
        }

        const wallet = await tx.wallet.findUnique({ where: { userId } });
        const player = "user" in tx
          ? await tx.user.findUnique({
              select: { id: true, phone: true, role: true },
              where: { id: userId },
            })
          : null;
        const adminUnlimited =
          Boolean(options.allowAdminUnlimitedAccess) &&
          player?.role === UserRole.ADMIN &&
          isAdminUnlimitedAccessEnabled();

        if (!wallet) {
          throw new Error("Wallet does not exist for user.");
        }

        if (!adminUnlimited && wallet.level < game.minLevel) {
          throw new Error("Level requirement has not been reached.");
        }

        if (!adminUnlimited && getTotalEnergy(wallet) < game.energyCost) {
          throw new Error("Not enough Energy.");
        }

        if (!adminUnlimited && "count" in tx.gameSession) {
          const recentStarts = await tx.gameSession.count({
            where: {
              startedAt: { gte: new Date(now.getTime() - 60_000) },
              userId,
            },
          });

          if (recentStarts >= 8) {
            await createFraudFlag(tx, {
              message: "Many game sessions were started in a short window.",
              metadata: {
                countLastMinute: recentStarts,
                gameSlug,
              },
              severity: FraudSeverity.MEDIUM,
              type: "GAME_START_RATE",
              userId,
            });
          }
        }

        const diamondGrid = game.slug === "diamond-grid" ? createDiamondGridSessionConfig(options.diamondGrid) : null;
        const session = await tx.gameSession.create({
          data: {
            energySpent: adminUnlimited ? 0 : game.energyCost,
            gameId: game.id,
            metadata: {
              adminTest: adminUnlimited,
              bypassedEnergyCost: adminUnlimited ? game.energyCost : 0,
              diamondGrid,
              diamondGridRun: diamondGrid ? { endedBy: null, revealedTiles: [] } : null,
              rulesVersion: 1,
              serverStartedAt: now.toISOString(),
              sourceType: adminUnlimited ? "ADMIN_TEST" : "GAME",
            },
            startedAt: now,
            status: GameSessionStatus.STARTED,
            userId,
          },
          include: { game: true },
        });

        if (adminUnlimited) {
          await logAdminAction({
            action: "ADMIN_UNLIMITED_GAME_PLAY",
            actorPhone: player?.phone,
            actorRole: player?.role,
            actorUserId: player?.id,
            metadata: {
              bypassedEnergyCost: game.energyCost,
              energyCost: game.energyCost,
              gameKey: game.slug,
              sessionId: session.id,
              sourceType: "ADMIN_TEST",
            },
            resourceId: game.id,
            resourceType: "GAME",
            sessionId: session.id,
            severity: "INFO",
            tx,
          });
        } else {
          await walletService.spendEnergyForGame(tx, {
            amount: game.energyCost,
            sourceId: session.id,
            userId,
          });

          await retentionService.recordGameStarted(tx, userId, game.slug, now);
        }

        return session;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async completeGameSession(
    userId: string,
    sessionId: string,
    score: number,
    metadata: GameMetadata,
    now = new Date(),
  ) {
    return this.db.$transaction(
      async (tx) => {
        const session = await tx.gameSession.findUnique({
          include: { game: true },
          where: { id: sessionId },
        });

        if (!session) {
          throw new Error("Game session was not found.");
        }

        if (session.userId !== userId) {
          await createFraudFlag(tx, {
            message: "Completion attempted for a game session owned by another user.",
            metadata: { sessionId },
            severity: FraudSeverity.HIGH,
            type: "GAME_SESSION_ACCESS",
            userId,
          });
          throw new Error("Game session does not belong to this user.");
        }

        if (session.status !== GameSessionStatus.STARTED) {
          throw new Error("Game session has already been completed.");
        }

        const isAdminTest = isAdminTestSession(session.metadata);
        const gameDefinition = getGameDefinition(session.game.slug);

        if (!gameDefinition) {
          throw new Error("Game rules are not configured.");
        }

        const elapsedMs = now.getTime() - session.startedAt.getTime();

        if (elapsedMs < gameDefinition.minDurationMs) {
          await createFraudFlag(tx, {
            message: "Game session was completed faster than the configured minimum duration.",
            metadata: {
              elapsedMs,
              gameSlug: session.game.slug,
              minDurationMs: gameDefinition.minDurationMs,
              score,
              sessionId,
            },
            severity: FraudSeverity.MEDIUM,
            type: "GAME_COMPLETION_TOO_FAST",
            userId,
          });
          throw new Error("Game session completed too quickly.");
        }

        try {
          validateGameScore(session.game.slug, score, metadata);
          validateSessionMetadata(session.game.slug, session.metadata, metadata);
        } catch (error) {
          const fraudType = classifyGameFraudType(session.game.slug, error);
          await createFraudFlag(tx, {
            message: error instanceof Error ? error.message : "Game score was rejected.",
            metadata: {
              gameSlug: session.game.slug,
              score,
              sessionId,
            },
            severity: FraudSeverity.MEDIUM,
            type: fraudType,
            userId,
          });
          throw error;
        }

        const settings = await getEconomySettings(tx);
        const reward = isAdminTest
          ? { coins: 0, tier: "low" as const, xp: 0 }
          : pickGameReward(settings, session.game.slug, score);
        const walletBeforeReward = await tx.wallet.findUniqueOrThrow({ where: { userId } });
        const updated = await tx.gameSession.updateMany({
          data: {
            coinDelta: reward.coins,
            completedAt: now,
            metadata: {
              ...getAdminTestMetadata(session.metadata),
              client: metadata as Prisma.InputJsonValue,
              diamondGrid: session.game.slug === "diamond-grid" ? getDiamondGridSessionConfig(session.metadata, false) : null,
              rewardTier: reward.tier,
              rulesVersion: 1,
            },
            score,
            status: GameSessionStatus.COMPLETED,
            xpEarned: reward.xp,
          },
          where: {
            id: session.id,
            status: GameSessionStatus.STARTED,
            userId,
          },
        });

        if (updated.count !== 1) {
          throw new Error("Game session has already been completed.");
        }

        if (!isAdminTest && reward.coins > 0) {
          await walletService.applyDelta(tx, {
            amount: reward.coins,
            currencyType: CurrencyType.COIN,
            direction: LedgerDirection.CREDIT,
            reason: "GAME_REWARD",
            sourceId: session.id,
            sourceType: "GAME",
            userId,
          });
        }

        const updatedWallet = isAdminTest
          ? walletBeforeReward
          : await walletService.applyDelta(tx, {
              amount: reward.xp,
              currencyType: CurrencyType.XP,
              direction: LedgerDirection.CREDIT,
              reason: "GAME_REWARD",
              sourceId: session.id,
              sourceType: "GAME",
              userId,
            });

        if (!isAdminTest) {
          await retentionService.recordGameCompleted(
            tx,
            userId,
            session.game.slug,
            score,
            walletBeforeReward.level,
            updatedWallet.level,
            buildGameMissionFacts(session.game.slug, metadata),
            now,
          );
        }

        const postGame = await retentionService.getPostGameRetentionSummary(tx, userId, now);

        return {
          leveledUp: updatedWallet.level > walletBeforeReward.level,
          postGame,
          reward,
          session: await tx.gameSession.findUniqueOrThrow({
            include: { game: true },
            where: { id: session.id },
          }),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async revealDiamondGridTile(userId: string, sessionId: string, tileIndex: number, now = new Date()) {
    return this.db.$transaction(
      async (tx) => {
        const session = await tx.gameSession.findUnique({
          include: { game: true },
          where: { id: sessionId },
        });

        if (!session) {
          throw new Error("Game session was not found.");
        }

        if (session.userId !== userId) {
          await createFraudFlag(tx, {
            message: "Reveal attempted for a Diamond Grid session owned by another user.",
            metadata: { sessionId, tileIndex },
            severity: FraudSeverity.HIGH,
            type: "DIAMOND_GRID_SESSION_ACCESS",
            userId,
          });
          throw new Error("Game session does not belong to this user.");
        }

        if (session.game.slug !== "diamond-grid" || session.status !== GameSessionStatus.STARTED) {
          throw new Error("Diamond Grid session is not active.");
        }

        const config = getDiamondGridSessionConfig(session.metadata, true);
        const runState = getDiamondGridRunState(session.metadata);

        if (!Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex >= config.totalTiles) {
          await createFraudFlag(tx, {
            message: "Diamond Grid reveal was outside the generated board.",
            metadata: { sessionId, tileIndex, totalTiles: config.totalTiles },
            severity: FraudSeverity.MEDIUM,
            type: "DIAMOND_GRID_IMPOSSIBLE_REVEAL",
            userId,
          });
          throw new Error("Diamond Grid reveal is outside the board.");
        }

        if (runState.endedBy) {
          throw new Error("Diamond Grid run has already ended.");
        }

        if (runState.revealedTiles.includes(tileIndex)) {
          await createFraudFlag(tx, {
            message: "Diamond Grid duplicate tile reveal was rejected.",
            metadata: { sessionId, tileIndex },
            severity: FraudSeverity.MEDIUM,
            type: "DIAMOND_GRID_DUPLICATE_TILE_REVEAL",
            userId,
          });
          throw new Error("Diamond Grid tile has already been revealed.");
        }

        const nextRevealedTiles = [...runState.revealedTiles, tileIndex];
        const bombIndexes = new Set(config.bombIndexes);
        const hitBomb = bombIndexes.has(tileIndex);
        const diamondsFound = nextRevealedTiles.filter((index) => !bombIndexes.has(index)).length;
        const endedBy = hitBomb
          ? "BOMB"
          : diamondsFound === config.safeTileCount
            ? "CLEAR_BOARD"
            : null;

        await tx.gameSession.update({
          data: {
            metadata: {
              ...jsonObjectOrEmpty(session.metadata),
              diamondGridRun: {
                endedBy,
                lastRevealAt: now.toISOString(),
                revealedTiles: nextRevealedTiles,
              },
            },
          },
          where: { id: session.id },
        });

        return {
          diamondsFound,
          hitBombIndex: hitBomb ? tileIndex : null,
          outcome: endedBy,
          revealedTiles: nextRevealedTiles,
          tileIndex,
          tileType: hitBomb ? ("HAZARD" as const) : ("DIAMOND" as const),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}

export const gameEngineService = new GameEngineService();

export function startGameSession(userId: string, gameSlug: string, options: StartGameSessionOptions = {}) {
  return gameEngineService.startGameSession(userId, gameSlug, new Date(), options);
}

function isAdminTestSession(metadata: Prisma.JsonValue) {
  const data = metadata as Record<string, unknown> | null;

  return Boolean(
    data &&
      typeof data === "object" &&
      !Array.isArray(data) &&
      data.adminTest === true,
  );
}

function getAdminTestMetadata(metadata: Prisma.JsonValue): Prisma.JsonObject {
  if (!isAdminTestSession(metadata)) {
    return {};
  }
  const data = metadata as Record<string, unknown>;

  return {
    adminTest: true,
    bypassedEnergyCost: typeof data.bypassedEnergyCost === "number" ? data.bypassedEnergyCost : 0,
    sourceType: "ADMIN_TEST",
  };
}

function buildGameMissionFacts(gameSlug: string, metadata: GameMetadata): GameMissionFacts {
  if (gameSlug === "diamond-grid" && "diamondsFound" in metadata) {
    return {
      diamondsFound: metadata.diamondsFound,
      securedDiamondGridReward: metadata.endedBy === "END_RUN" && metadata.diamondsFound > 0,
    };
  }

  if (gameSlug === "rocket-climb" && "altitude" in metadata) {
    return {
      rocketAltitude: metadata.altitude,
    };
  }

  if (gameSlug === "reaction-rush" && "hits" in metadata) {
    const attempts = metadata.hits + metadata.misses;
    const accuracy = attempts > 0 ? Math.round((metadata.hits / attempts) * 100) : 0;

    return {
      highAccuracyReactionRush: accuracy >= 80,
    };
  }

  if (gameSlug === "quiz-battle" && "questionsAnswered" in metadata) {
    return {
      quizQuestionsAnswered: metadata.questionsAnswered,
    };
  }

  if (gameSlug === "block-puzzle-2048") {
    return {
      puzzleGamePlayed: true,
    };
  }

  return {};
}

export function completeGameSession(
  userId: string,
  sessionId: string,
  score: number,
  metadata: GameMetadata,
) {
  return gameEngineService.completeGameSession(userId, sessionId, score, metadata);
}

export function revealDiamondGridTile(userId: string, sessionId: string, tileIndex: number) {
  return gameEngineService.revealDiamondGridTile(userId, sessionId, tileIndex);
}

export function calculateGameReward(gameSlug: string, score: number, metadata: GameMetadata) {
  return calculateRewardFromRules(gameSlug, score, metadata);
}

export function validateGameScore(gameSlug: string, score: number, metadata: GameMetadata) {
  return validateScoreFromRules(gameSlug, score, metadata);
}

async function createFraudFlag(
  tx: GameEngineTx,
  data: {
    message: string;
    metadata: Prisma.InputJsonValue;
    severity: FraudSeverity;
    type: string;
    userId: string;
  },
) {
  return tx.fraudFlag.create({ data });
}

function classifyGameFraudType(gameSlug: string, error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : "";

  if (gameSlug === "diamond-grid" && message.includes("duplicate tile")) {
    return "DIAMOND_GRID_DUPLICATE_TILE_REVEAL";
  }

  if (gameSlug === "diamond-grid") {
    return "DIAMOND_GRID_IMPOSSIBLE_REVEAL";
  }

  if (gameSlug === "rocket-climb") {
    return "ROCKET_CLIMB_IMPOSSIBLE_ALTITUDE";
  }

  if (gameSlug === "reaction-rush") {
    return "REACTION_RUSH_IMPOSSIBLE_SPEED";
  }

  if (gameSlug === "block-puzzle-2048") {
    return "PUZZLE_SUSPICIOUS_SCORE";
  }

  return "GAME_SCORE_REJECTED";
}

function createDiamondGridSessionConfig(options?: StartGameSessionOptions["diamondGrid"]): DiamondGridSessionConfig {
  const fallback = getDefaultDiamondGridSettings();
  const gridSize = options?.gridSize ?? fallback.gridSize;
  const bombCount = options?.bombCount ?? fallback.bombCount;

  validateDiamondGridSettings(gridSize, bombCount);

  const safeGridSize = gridSize as DiamondGridSessionConfig["gridSize"];
  const totalTiles = safeGridSize * safeGridSize;
  const bombIndexes = pickUniqueTileIndexes(totalTiles, bombCount);

  return {
    bombCount,
    bombIndexes,
    gridSize: safeGridSize,
    safeTileCount: totalTiles - bombCount,
    totalTiles,
  };
}

function pickUniqueTileIndexes(totalTiles: number, count: number) {
  const indexes = new Set<number>();

  while (indexes.size < count) {
    indexes.add(randomInt(totalTiles));
  }

  return [...indexes].sort((a, b) => a - b);
}

function validateSessionMetadata(gameSlug: string, rawSessionMetadata: unknown, metadata: GameMetadata) {
  if (gameSlug !== "diamond-grid") {
    return;
  }

  const sessionConfig = getDiamondGridSessionConfig(rawSessionMetadata, true);
  const shouldValidateServerRun = hasDiamondGridRunState(rawSessionMetadata);
  const serverRun = getDiamondGridRunState(rawSessionMetadata);
  const run = metadata as DiamondGridMetadata;
  const bombs = new Set(sessionConfig.bombIndexes);
  const safeReveals = run.revealedTiles.filter((tile) => !bombs.has(tile));
  const bombReveals = run.revealedTiles.filter((tile) => bombs.has(tile));

  if (
    run.gridSize !== sessionConfig.gridSize ||
    run.bombCount !== sessionConfig.bombCount ||
    run.totalTiles !== sessionConfig.totalTiles ||
    run.safeTileCount !== sessionConfig.safeTileCount ||
    run.diamondCount !== sessionConfig.safeTileCount ||
    run.diamondsFound !== safeReveals.length
  ) {
    throw new Error("Diamond Grid run does not match the generated board.");
  }

  if (shouldValidateServerRun && !sameNumberArray(run.revealedTiles, serverRun.revealedTiles)) {
    throw new Error("Diamond Grid run does not match server reveal history.");
  }

  if (shouldValidateServerRun && serverRun.endedBy && run.endedBy !== serverRun.endedBy) {
    throw new Error("Diamond Grid ending does not match server reveal history.");
  }

  if (run.endedBy === "BOMB") {
    const lastTile = run.revealedTiles.at(-1);

    if (bombReveals.length !== 1 || run.hitBombIndex !== lastTile || !bombs.has(run.hitBombIndex)) {
      throw new Error("Diamond Grid elimination details do not match the generated board.");
    }

    return;
  }

  if (bombReveals.length > 0) {
    throw new Error("Diamond Grid safe ending cannot include a hazard tile.");
  }

  if (run.endedBy === "CLEAR_BOARD" && safeReveals.length !== sessionConfig.safeTileCount) {
    throw new Error("Diamond Grid clear-board details do not match the generated board.");
  }
}

function getDiamondGridSessionConfig(rawMetadata: unknown, includeBombIndexes: true): DiamondGridSessionConfig;
function getDiamondGridSessionConfig(
  rawMetadata: unknown,
  includeBombIndexes: false,
): Omit<DiamondGridSessionConfig, "bombIndexes">;
function getDiamondGridSessionConfig(rawMetadata: unknown, includeBombIndexes: boolean) {
  if (!rawMetadata || typeof rawMetadata !== "object" || !("diamondGrid" in rawMetadata)) {
    throw new Error("Diamond Grid board was not generated for this session.");
  }

  const config = (rawMetadata as { diamondGrid?: unknown }).diamondGrid;

  if (!isDiamondGridSessionConfig(config)) {
    throw new Error("Diamond Grid board settings are invalid.");
  }

  if (includeBombIndexes) {
    return config;
  }

  return {
    bombCount: config.bombCount,
    gridSize: config.gridSize,
    safeTileCount: config.safeTileCount,
    totalTiles: config.totalTiles,
  };
}

function getDiamondGridRunState(rawMetadata: unknown): DiamondGridRunState {
  if (!rawMetadata || typeof rawMetadata !== "object" || !("diamondGridRun" in rawMetadata)) {
    return { endedBy: null, revealedTiles: [] };
  }

  const run = (rawMetadata as { diamondGridRun?: unknown }).diamondGridRun;

  if (!run || typeof run !== "object" || Array.isArray(run)) {
    return { endedBy: null, revealedTiles: [] };
  }

  const data = run as { endedBy?: unknown; revealedTiles?: unknown };
  const endedBy =
    data.endedBy === "BOMB" || data.endedBy === "CLEAR_BOARD" || data.endedBy === "END_RUN"
      ? data.endedBy
      : null;
  const revealedTiles = Array.isArray(data.revealedTiles) && data.revealedTiles.every((tile) => Number.isInteger(tile))
    ? data.revealedTiles
    : [];

  return { endedBy, revealedTiles };
}

function hasDiamondGridRunState(rawMetadata: unknown) {
  return Boolean(rawMetadata && typeof rawMetadata === "object" && "diamondGridRun" in rawMetadata);
}

function jsonObjectOrEmpty(value: Prisma.JsonValue): Prisma.JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function sameNumberArray(left: number[], right: number[]) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}
