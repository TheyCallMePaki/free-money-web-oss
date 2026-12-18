import { CurrencyType, GameSessionStatus, LedgerDirection, UserRole } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { GameEngineService } from "./game-engine";
import { calculateGameScore } from "./game-rules";

function createGameEngineDb(options: {
  baseEnergy?: number;
  bonusEnergy?: number;
  energy?: number;
  sessionStartedAt?: Date;
  userRole?: UserRole;
} = {}) {
  const now = new Date("2026-06-04T12:00:00.000Z");
  const game = {
    createdAt: now,
    description: "Reveal a 6x6 pattern.",
    energyCost: 1,
    id: "game-1",
    minLevel: 1,
    slug: "diamond-grid",
    status: "ACTIVE",
    title: "Diamond Grid Puzzle",
    updatedAt: now,
  };
  let wallet = {
    baseEnergy: options.baseEnergy ?? options.energy ?? 1,
    bonusEnergy: options.bonusEnergy ?? 0,
    coinBalance: 0,
    energyShardBalance: 0,
    extraEnergyEarnedToday: 0,
    lastDailyEnergyRefreshAt: now,
    level: 1,
    pointBalance: 0,
    userId: "user-1",
    xpBalance: 0,
  };
  let session = {
    coinDelta: 0,
    completedAt: null as Date | null,
    energySpent: 1,
    game,
    gameId: game.id,
    id: "session-1",
    metadata: {
      diamondGrid: {
        bombCount: 20,
        bombIndexes: Array.from({ length: 20 }, (_, index) => index + 16),
        gridSize: 6,
        safeTileCount: 16,
        totalTiles: 36,
      },
      rulesVersion: 1,
    },
    score: null as number | null,
    startedAt: options.sessionStartedAt ?? new Date("2026-06-04T11:59:52.000Z"),
    status: GameSessionStatus.STARTED,
    userId: "user-1",
    xpEarned: 0,
  };
  const ledgerEntries: Array<Record<string, unknown>> = [];
  const fraudFlags: Array<Record<string, unknown>> = [];
  const adminAuditLogs: Array<Record<string, unknown>> = [];

  const db = {
    async $transaction<T>(callback: (tx: unknown) => Promise<T>) {
      return callback({
        dailyUserState: {
          async upsert() {
            return {};
          },
        },
        fraudFlag: {
          async create({ data }: { data: Record<string, unknown> }) {
            fraudFlags.push(data);
            return data;
          },
        },
        game: {
          async findUnique() {
            return game;
          },
        },
        gameSession: {
          async create({ data }: { data: Partial<typeof session> }) {
            session = { ...session, ...data };
            return session;
          },
          async findUnique() {
            return session;
          },
          async findUniqueOrThrow() {
            return session;
          },
          async updateMany({ data }: { data: Record<string, unknown> }) {
            if (session.status !== GameSessionStatus.STARTED) {
              return { count: 0 };
            }

            session = { ...session, ...data };
            return { count: 1 };
          },
        },
        ledgerEntry: {
          async create({ data }: { data: Record<string, unknown> }) {
            ledgerEntries.push(data);
            return data;
          },
        },
        adminAuditLog: {
          async create({ data }: { data: Record<string, unknown> }) {
            adminAuditLogs.push(data);
            return data;
          },
        },
        mission: {
          async findMany() {
            return [];
          },
        },
        missionProgress: {
          async findMany() {
            return [];
          },
        },
        referral: {
          async findUnique() {
            return null;
          },
        },
        user: {
          async findUnique() {
            return {
              id: "user-1",
              phone: "+989000000001",
              role: options.userRole ?? UserRole.USER,
            };
          },
        },
        wallet: {
          async findUnique() {
            return wallet;
          },
          async findUniqueOrThrow() {
            return wallet;
          },
          async update({ data }: { data: Partial<typeof wallet> }) {
            wallet = { ...wallet, ...data };
            return wallet;
          },
        },
      });
    },
  };

  return {
    adminAuditLogs,
    db,
    fraudFlags,
    ledgerEntries,
    now,
    session: () => session,
    wallet: () => wallet,
  };
}

describe("GameEngineService", () => {
  it("starts a game by spending one Energy through the ledger", async () => {
    const fake = createGameEngineDb();
    const service = new GameEngineService(fake.db as never);

    const session = await service.startGameSession("user-1", "diamond-grid", fake.now, {
      diamondGrid: { bombCount: 12, gridSize: 5 },
    });

    expect(fake.wallet()).toMatchObject({ baseEnergy: 0, bonusEnergy: 0 });
    expect(session.metadata).toMatchObject({
      diamondGrid: {
        bombCount: 12,
        gridSize: 5,
        safeTileCount: 13,
        totalTiles: 25,
      },
    });
    expect(fake.ledgerEntries).toMatchObject([
      {
        amount: 1,
        currencyType: CurrencyType.ENERGY,
        direction: LedgerDirection.DEBIT,
        reason: "GAME_SPEND_BASE",
      },
    ]);
  });

  it("starts a game by spending base Energy before bonus Energy", async () => {
    const fake = createGameEngineDb({ baseEnergy: 0, bonusEnergy: 1 });
    const service = new GameEngineService(fake.db as never);

    await service.startGameSession("user-1", "diamond-grid", fake.now, {
      diamondGrid: { bombCount: 12, gridSize: 5 },
    });

    expect(fake.wallet()).toMatchObject({ baseEnergy: 0, bonusEnergy: 0 });
    expect(fake.ledgerEntries).toMatchObject([
      {
        amount: 1,
        balanceAfter: 0,
        currencyType: CurrencyType.ENERGY,
        direction: LedgerDirection.DEBIT,
        metadata: { energyBucket: "BONUS" },
        reason: "GAME_SPEND_BONUS",
      },
    ]);
  });

  it("lets admins start test games without spending Energy", async () => {
    const fake = createGameEngineDb({ baseEnergy: 0, bonusEnergy: 0, userRole: UserRole.ADMIN });
    const service = new GameEngineService(fake.db as never);
    const previousAdminUnlimitedAccess = process.env.ADMIN_UNLIMITED_ACCESS;
    process.env.ADMIN_UNLIMITED_ACCESS = "true";

    try {
      const session = await service.startGameSession("user-1", "diamond-grid", fake.now, {
        allowAdminUnlimitedAccess: true,
        diamondGrid: { bombCount: 12, gridSize: 5 },
      });

      expect(fake.wallet()).toMatchObject({ baseEnergy: 0, bonusEnergy: 0 });
      expect(session.energySpent).toBe(0);
      expect(session.metadata).toMatchObject({
        adminTest: true,
        bypassedEnergyCost: 1,
        sourceType: "ADMIN_TEST",
      });
      expect(fake.ledgerEntries).toHaveLength(0);
      expect(fake.adminAuditLogs).toMatchObject([
        {
          action: "ADMIN_UNLIMITED_GAME_PLAY",
          actorUserId: "user-1",
          resourceType: "GAME",
        },
      ]);
    } finally {
      if (previousAdminUnlimitedAccess === undefined) {
        delete process.env.ADMIN_UNLIMITED_ACCESS;
      } else {
        process.env.ADMIN_UNLIMITED_ACCESS = previousAdminUnlimitedAccess;
      }
    }
  });

  it("rejects invalid Diamond Grid settings before spending Energy", async () => {
    const fake = createGameEngineDb();
    const service = new GameEngineService(fake.db as never);

    await expect(
      service.startGameSession("user-1", "diamond-grid", fake.now, {
        diamondGrid: { bombCount: 9, gridSize: 4 },
      }),
    ).rejects.toThrow("Diamond Grid 4x4 requires 2-8 hazards.");

    expect(fake.wallet()).toMatchObject({ baseEnergy: 1, bonusEnergy: 0 });
    expect(fake.ledgerEntries).toHaveLength(0);
  });

  it("completes a game with Coin and XP ledger credits only", async () => {
    const fake = createGameEngineDb();
    const service = new GameEngineService(fake.db as never);
    const metadata = {
      accuracy: 100,
      bombCount: 20,
      clearBoard: true,
      diamondCount: 16,
      diamondsFound: 16,
      endedBy: "CLEAR_BOARD" as const,
      gridSize: 6 as const,
      hitBombIndex: null,
      movesUsed: 16,
      revealedTiles: Array.from({ length: 16 }, (_, index) => index),
      safeTileCount: 16,
      totalRevealed: 16,
      totalTiles: 36,
    };
    const score = calculateGameScore("diamond-grid", metadata);

    const result = await service.completeGameSession("user-1", "session-1", score, metadata, fake.now);

    expect(result.reward).toEqual({ coins: 80, tier: "high", xp: 30 });
    expect(fake.wallet().coinBalance).toBe(80);
    expect(fake.wallet().xpBalance).toBe(30);
    expect(fake.wallet().pointBalance).toBe(0);
    expect(fake.ledgerEntries.map((entry) => entry.currencyType)).toEqual([
      CurrencyType.COIN,
      CurrencyType.XP,
    ]);
  });

  it("completes Diamond Grid with a bomb ending and reduced reward", async () => {
    const fake = createGameEngineDb();
    const service = new GameEngineService(fake.db as never);
    const metadata = {
      accuracy: 50,
      bombCount: 20,
      clearBoard: false,
      diamondCount: 16,
      diamondsFound: 1,
      endedBy: "BOMB" as const,
      gridSize: 6 as const,
      hitBombIndex: 16,
      movesUsed: 2,
      revealedTiles: [0, 16],
      safeTileCount: 16,
      totalRevealed: 2,
      totalTiles: 36,
    };
    const score = calculateGameScore("diamond-grid", metadata);

    const result = await service.completeGameSession("user-1", "session-1", score, metadata, fake.now);

    expect(result.session.status).toBe(GameSessionStatus.COMPLETED);
    expect(result.reward).toEqual({ coins: 0, tier: "low", xp: 5 });
    expect(fake.session().coinDelta).toBe(0);
    expect(fake.session().xpEarned).toBe(5);
    expect(fake.ledgerEntries.map((entry) => entry.currencyType)).toEqual([CurrencyType.XP]);
  });

  it("secures a Diamond Grid End Run reward", async () => {
    const fake = createGameEngineDb();
    const service = new GameEngineService(fake.db as never);
    const metadata = {
      accuracy: 100,
      bombCount: 20,
      clearBoard: false,
      diamondCount: 16,
      diamondsFound: 13,
      endedBy: "END_RUN" as const,
      gridSize: 6 as const,
      hitBombIndex: null,
      movesUsed: 13,
      revealedTiles: Array.from({ length: 13 }, (_, index) => index),
      safeTileCount: 16,
      totalRevealed: 13,
      totalTiles: 36,
    };
    const score = calculateGameScore("diamond-grid", metadata);

    const result = await service.completeGameSession("user-1", "session-1", score, metadata, fake.now);

    expect(result.reward).toEqual({ coins: 80, tier: "high", xp: 30 });
    expect(fake.wallet().coinBalance).toBe(80);
    expect(fake.wallet().xpBalance).toBe(30);
    expect(fake.session().metadata).toMatchObject({
      rewardTier: "high",
    });
  });

  it("flags and rejects sessions completed too quickly", async () => {
    const fake = createGameEngineDb({ sessionStartedAt: new Date("2026-06-04T11:59:59.000Z") });
    const service = new GameEngineService(fake.db as never);
    const metadata = {
      accuracy: 100,
      bombCount: 20,
      clearBoard: true,
      diamondCount: 16,
      diamondsFound: 16,
      endedBy: "CLEAR_BOARD" as const,
      gridSize: 6 as const,
      hitBombIndex: null,
      movesUsed: 16,
      revealedTiles: Array.from({ length: 16 }, (_, index) => index),
      safeTileCount: 16,
      totalRevealed: 16,
      totalTiles: 36,
    };
    const score = calculateGameScore("diamond-grid", metadata);

    await expect(
      service.completeGameSession("user-1", "session-1", score, metadata, fake.now),
    ).rejects.toThrow("Game session completed too quickly.");

    expect(fake.fraudFlags).toMatchObject([
      {
        type: "GAME_COMPLETION_TOO_FAST",
      },
    ]);
    expect(fake.ledgerEntries).toHaveLength(0);
  });

  it("flags duplicate Diamond Grid tile reveals", async () => {
    const fake = createGameEngineDb();
    const service = new GameEngineService(fake.db as never);
    const metadata = {
      accuracy: 100,
      bombCount: 20,
      clearBoard: false,
      diamondCount: 16,
      diamondsFound: 2,
      endedBy: "END_RUN" as const,
      gridSize: 6 as const,
      hitBombIndex: null,
      movesUsed: 2,
      revealedTiles: [0, 0],
      safeTileCount: 16,
      totalRevealed: 2,
      totalTiles: 36,
    };

    await expect(
      service.completeGameSession("user-1", "session-1", 100, metadata, fake.now),
    ).rejects.toThrow("Diamond Grid Puzzle duplicate tile reveal detected.");

    expect(fake.fraudFlags).toMatchObject([
      {
        type: "DIAMOND_GRID_DUPLICATE_TILE_REVEAL",
      },
    ]);
    expect(fake.ledgerEntries).toHaveLength(0);
  });
});
