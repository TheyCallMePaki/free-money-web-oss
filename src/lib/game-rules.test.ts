import { describe, expect, it } from "vitest";

import {
  calculateGameReward,
  calculateGameScore,
  resolveGameAvailability,
  validateDiamondGridSettings,
  validateGameScore,
} from "./game-rules";

describe("game rules", () => {
  it("defaults implemented core games to playable when database config is missing", () => {
    expect(resolveGameAvailability("diamond-grid", null)).toMatchObject({ isPlayable: true, status: "ACTIVE" });
    expect(resolveGameAvailability("rocket-climb", undefined)).toMatchObject({ isPlayable: true, status: "ACTIVE" });
    expect(resolveGameAvailability("reaction-rush", undefined)).toMatchObject({ isPlayable: true, status: "ACTIVE" });
    expect(resolveGameAvailability("quiz-battle", undefined)).toMatchObject({ isPlayable: true, status: "ACTIVE" });
    expect(resolveGameAvailability("block-puzzle-2048", undefined)).toMatchObject({ isPlayable: true, status: "ACTIVE" });
  });

  it("defaults future games to coming soon when database config is missing", () => {
    expect(resolveGameAvailability("chess", null)).toMatchObject({ isPlayable: false, status: "DISABLED" });
    expect(resolveGameAvailability("takhte-nard", undefined)).toMatchObject({ isPlayable: false, status: "DISABLED" });
  });

  it("keeps Diamond Grid rewards modest and separated from Points", () => {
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
      revealedTiles: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      safeTileCount: 16,
      totalRevealed: 16,
      totalTiles: 36,
    };
    const score = calculateGameScore("diamond-grid", metadata);
    const reward = calculateGameReward("diamond-grid", score, metadata);

    expect(score).toBe(1_000);
    expect(reward).toEqual({ coins: 80, tier: "high", xp: 30 });
    expect(reward).not.toHaveProperty("points");
  });

  it("blocks Diamond Grid hazard counts outside the selected grid limits", () => {
    expect(() => validateDiamondGridSettings(3, 0)).toThrow("Diamond Grid 3x3 requires 1-4 hazards.");
    expect(() => validateDiamondGridSettings(4, 8)).not.toThrow();
    expect(() => validateDiamondGridSettings(6, 21)).toThrow("Diamond Grid 6x6 requires 4-20 hazards.");
  });

  it("rejects impossible Rocket Climb scores", () => {
    const metadata = {
      altitude: 1_501,
      combo: 15,
      endedBy: "END_RUN" as const,
      heat: 20,
      stability: 90,
      timingBonus: 200,
    };

    expect(() => validateGameScore("rocket-climb", 1_700, metadata)).toThrow(
      "Rocket Climb score details are impossible.",
    );
  });

  it("reduces Rocket Climb rewards after overheat elimination", () => {
    const secured = {
      altitude: 1_450,
      combo: 13,
      endedBy: "END_RUN" as const,
      heat: 66,
      stability: 82,
      timingBonus: 82,
    };
    const overheated = {
      ...secured,
      endedBy: "OVERHEAT" as const,
      heat: 100,
      stability: 0,
      timingBonus: 0,
    };
    const securedScore = calculateGameScore("rocket-climb", secured);
    const overheatedScore = calculateGameScore("rocket-climb", overheated);
    const reward = calculateGameReward("rocket-climb", overheatedScore, overheated);

    expect(overheatedScore).toBeLessThan(securedScore);
    expect(reward).toEqual({ coins: 25, tier: "medium", xp: 10 });
    expect(reward).not.toHaveProperty("points");
  });

  it("rejects scores that do not match Reaction Rush details", () => {
    const metadata = {
      averageReactionMs: 320,
      bestStreak: 8,
      hits: 10,
      misses: 2,
      rounds: 12,
    };

    expect(() => validateGameScore("reaction-rush", 1_800, metadata)).toThrow(
      "Score does not match the submitted game details.",
    );
  });

  it("scores Quiz Battle from correct answers and speed without Points", () => {
    const metadata = {
      averageAnswerMs: 520,
      bestStreak: 7,
      correctAnswers: 7,
      perfectRun: true,
      questionsAnswered: 7,
      totalQuestions: 7,
    };
    const score = calculateGameScore("quiz-battle", metadata);
    const reward = calculateGameReward("quiz-battle", score, metadata);

    expect(score).toBeGreaterThanOrEqual(1_850);
    expect(reward).toEqual({ coins: 65, tier: "high", xp: 25 });
    expect(reward).not.toHaveProperty("points");
  });

  it("rejects impossible Quiz Battle answer counts", () => {
    const metadata = {
      averageAnswerMs: 600,
      bestStreak: 6,
      correctAnswers: 6,
      perfectRun: false,
      questionsAnswered: 6,
      totalQuestions: 5,
    };

    expect(() => validateGameScore("quiz-battle", 1_000, metadata)).toThrow(
      "Quiz Battle score details are impossible.",
    );
  });

  it("scores Block Puzzle 2048 from board strength without Points", () => {
    const metadata = {
      bestTile: 1024,
      board: [1024, 512, 256, 128, 64, 32, 16, 8, 4, 2, 0, 0, 0, 0, 0, 0],
      boardSize: 4 as const,
      emptyCells: 6,
      endedBy: "END_RUN" as const,
      merges: 22,
      moves: 34,
      tileScore: 1_420,
    };
    const score = calculateGameScore("block-puzzle-2048", metadata);
    const reward = calculateGameReward("block-puzzle-2048", score, metadata);

    expect(score).toBeGreaterThanOrEqual(3_400);
    expect(reward).toEqual({ coins: 75, tier: "high", xp: 30 });
    expect(reward).not.toHaveProperty("points");
  });

  it("rejects Block Puzzle 2048 boards with mismatched empty cells", () => {
    const metadata = {
      bestTile: 16,
      board: [16, 8, 4, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      boardSize: 4 as const,
      emptyCells: 3,
      endedBy: "END_RUN" as const,
      merges: 3,
      moves: 5,
      tileScore: 28,
    };

    expect(() => validateGameScore("block-puzzle-2048", 100, metadata)).toThrow(
      "Block Puzzle 2048 score details are impossible.",
    );
  });
});
