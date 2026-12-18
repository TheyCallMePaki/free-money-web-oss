export const gameCatalog = [
  {
    accent: "from-red-500/30 via-rose-500/15 to-cyan-400/10",
    description: "Choose a grid, tune the hazard count, reveal diamonds, and end the run before elimination.",
    energyCost: 1,
    maxCoinReward: 80,
    maxScore: 1_000,
    maxXpReward: 30,
    minDurationMs: 4_000,
    minLevel: 1,
    slug: "diamond-grid",
    title: "Diamond Grid Puzzle",
  },
  {
    accent: "from-cyan-400/25 via-red-500/10 to-rose-500/20",
    description: "Guide an auto-climbing rocket and end the run with clean timing.",
    energyCost: 1,
    maxCoinReward: 70,
    maxScore: 1_700,
    maxXpReward: 25,
    minDurationMs: 3_000,
    minLevel: 1,
    slug: "rocket-climb",
    title: "Rocket Climb",
  },
  {
    accent: "from-fuchsia-400/20 via-red-500/20 to-cyan-400/15",
    description: "React to visual prompts, keep accuracy high, and build a streak.",
    energyCost: 1,
    maxCoinReward: 60,
    maxScore: 1_800,
    maxXpReward: 25,
    minDurationMs: 4_000,
    minLevel: 1,
    slug: "reaction-rush",
    title: "Reaction Rush",
  },
  {
    accent: "from-red-500/25 via-cyan-400/15 to-zinc-100/10",
    description: "Answer rapid-fire arena questions. Correct answers, speed, and streaks raise the score.",
    energyCost: 1,
    maxCoinReward: 65,
    maxScore: 2_400,
    maxXpReward: 25,
    minDurationMs: 4_000,
    minLevel: 1,
    slug: "quiz-battle",
    title: "Quiz Battle",
  },
  {
    accent: "from-cyan-400/18 via-red-500/20 to-amber-200/10",
    description: "Slide numbered blocks, combine matches, and end the run with the strongest board you can build.",
    energyCost: 1,
    maxCoinReward: 75,
    maxScore: 5_000,
    maxXpReward: 30,
    minDurationMs: 5_000,
    minLevel: 1,
    slug: "block-puzzle-2048",
    title: "Block Puzzle 2048",
  },
  {
    accent: "from-zinc-100/12 via-red-500/15 to-cyan-400/10",
    description: "Classic board strategy is being shaped for short, skill-first Challenge sessions.",
    energyCost: 1,
    maxCoinReward: 0,
    maxScore: 0,
    maxXpReward: 0,
    minDurationMs: 0,
    minLevel: 1,
    slug: "chess",
    title: "Chess",
  },
  {
    accent: "from-red-500/18 via-zinc-100/10 to-cyan-400/12",
    description: "Takhte Nard is coming as a polished traditional game room with Energy-based play.",
    energyCost: 1,
    maxCoinReward: 0,
    maxScore: 0,
    maxXpReward: 0,
    minDurationMs: 0,
    minLevel: 1,
    slug: "takhte-nard",
    title: "Takhte Nard",
  },
  {
    accent: "from-cyan-400/15 via-red-500/18 to-zinc-100/10",
    description: "Hokm is planned for team-minded traditional play with compliant progression rewards.",
    energyCost: 1,
    maxCoinReward: 0,
    maxScore: 0,
    maxXpReward: 0,
    minDurationMs: 0,
    minLevel: 1,
    slug: "hokm",
    title: "Hokm",
  },
  {
    accent: "from-red-500/20 via-fuchsia-400/10 to-cyan-400/10",
    description: "Dama is in preview for fast board tactics, score tracking, and progression loops.",
    energyCost: 1,
    maxCoinReward: 0,
    maxScore: 0,
    maxXpReward: 0,
    minDurationMs: 0,
    minLevel: 1,
    slug: "dama",
    title: "Dama",
  },
] as const;

export type GameSlug = (typeof gameCatalog)[number]["slug"];

export const corePlayableGameSlugs = [
  "diamond-grid",
  "rocket-climb",
  "reaction-rush",
  "quiz-battle",
  "block-puzzle-2048",
] as const satisfies readonly GameSlug[];

export type CorePlayableGameSlug = (typeof corePlayableGameSlugs)[number];

export function isCorePlayableGameSlug(value: string): value is CorePlayableGameSlug {
  return corePlayableGameSlugs.includes(value as CorePlayableGameSlug);
}

export function getDefaultGameStatus(gameSlug: string): "ACTIVE" | "DISABLED" {
  return isCorePlayableGameSlug(gameSlug) ? "ACTIVE" : "DISABLED";
}

export function resolveGameAvailability(gameSlug: string, configuredStatus?: string | null) {
  const status = configuredStatus ?? getDefaultGameStatus(gameSlug);

  return {
    isPlayable: status === "ACTIVE",
    status,
  };
}

export const diamondGridBombLimits = {
  3: { max: 4, min: 1 },
  4: { max: 8, min: 2 },
  5: { max: 12, min: 3 },
  6: { max: 20, min: 4 },
} as const;

export type DiamondGridSize = keyof typeof diamondGridBombLimits;
export type DiamondGridOutcome = "BOMB" | "CLEAR_BOARD" | "END_RUN";

export type DiamondGridSessionConfig = {
  bombCount: number;
  bombIndexes: number[];
  gridSize: DiamondGridSize;
  safeTileCount: number;
  totalTiles: number;
};

export type DiamondGridMetadata = {
  accuracy: number;
  bombCount: number;
  clearBoard: boolean;
  diamondCount: number;
  diamondsFound: number;
  endedBy: DiamondGridOutcome;
  gridSize: DiamondGridSize;
  hitBombIndex: number | null;
  movesUsed: number;
  revealedTiles: number[];
  safeTileCount: number;
  totalTiles: number;
  totalRevealed: number;
};

export type RocketClimbMetadata = {
  altitude: number;
  combo: number;
  endedBy: "END_RUN" | "OVERHEAT";
  heat: number;
  stability: number;
  timingBonus: number;
};

export type ReactionRushMetadata = {
  averageReactionMs: number;
  bestStreak: number;
  hits: number;
  misses: number;
  rounds: number;
};

export type QuizBattleMetadata = {
  averageAnswerMs: number;
  bestStreak: number;
  correctAnswers: number;
  perfectRun: boolean;
  questionsAnswered: number;
  totalQuestions: number;
};

export type BlockPuzzle2048Metadata = {
  bestTile: number;
  board: number[];
  boardSize: 4;
  emptyCells: number;
  endedBy: "BOARD_FULL" | "END_RUN";
  merges: number;
  moves: number;
  tileScore: number;
};

export type GameMetadata =
  | BlockPuzzle2048Metadata
  | DiamondGridMetadata
  | QuizBattleMetadata
  | ReactionRushMetadata
  | RocketClimbMetadata;

export type GameReward = {
  coins: number;
  xp: number;
  tier: "low" | "medium" | "high";
};

export function getGameDefinition(gameSlug: string) {
  return gameCatalog.find((game) => game.slug === gameSlug) ?? null;
}

export function calculateGameScore(gameSlug: string, metadata: GameMetadata) {
  if (gameSlug === "diamond-grid" && isDiamondGridMetadata(metadata)) {
    const progress = metadata.safeTileCount > 0 ? metadata.diamondsFound / metadata.safeTileCount : 0;
    const riskWeight = metadata.totalTiles > 0 ? metadata.bombCount / metadata.totalTiles : 0;
    const diamondScore = metadata.diamondsFound * (28 + metadata.gridSize * 5);
    const progressScore = Math.round(progress * 500);
    const riskScore = Math.round(progress * riskWeight * 350);
    const safeEndBonus = metadata.endedBy === "END_RUN" ? 80 + Math.round(progress * 120) : 0;
    const clearBonus = metadata.endedBy === "CLEAR_BOARD" ? 250 + metadata.gridSize * 35 + metadata.bombCount * 8 : 0;
    const eliminationWeight = metadata.endedBy === "BOMB" ? 0.35 : 1;

    return clampScore(
      Math.round((diamondScore + progressScore + riskScore + safeEndBonus + clearBonus) * eliminationWeight),
      0,
      1_000,
    );
  }

  if (gameSlug === "rocket-climb" && isRocketClimbMetadata(metadata)) {
    const heatPenalty = metadata.heat > 70 ? Math.round((metadata.heat - 70) * 6) : 0;
    const stabilityScore = Math.round(metadata.stability * 2.2);
    const rawScore = metadata.altitude + metadata.combo * 38 + metadata.timingBonus + stabilityScore - heatPenalty;
    const outcomeWeight = metadata.endedBy === "OVERHEAT" ? 0.46 : 1;

    return clampScore(Math.round(rawScore * outcomeWeight), 0, 1_700);
  }

  if (gameSlug === "reaction-rush" && isReactionRushMetadata(metadata)) {
    const speedBonus = metadata.hits > 0 ? Math.max(0, 700 - metadata.averageReactionMs) : 0;
    const rawScore = metadata.hits * 120 + metadata.bestStreak * 35 + speedBonus - metadata.misses * 80;

    return clampScore(Math.round(rawScore), 0, 1_800);
  }

  if (gameSlug === "quiz-battle" && isQuizBattleMetadata(metadata)) {
    const accuracy = metadata.totalQuestions > 0 ? metadata.correctAnswers / metadata.totalQuestions : 0;
    const speedBonus = metadata.correctAnswers > 0 ? Math.max(0, 850 - metadata.averageAnswerMs) : 0;
    const streakBonus = metadata.bestStreak * 55;
    const perfectBonus = metadata.perfectRun ? 240 : 0;
    const volumeBonus = metadata.totalQuestions > 5 ? (metadata.totalQuestions - 5) * 35 : 0;
    const rawScore =
      metadata.correctAnswers * 175 +
      Math.round(accuracy * 320) +
      speedBonus +
      streakBonus +
      perfectBonus +
      volumeBonus;

    return clampScore(Math.round(rawScore), 0, 2_400);
  }

  if (gameSlug === "block-puzzle-2048" && isBlockPuzzle2048Metadata(metadata)) {
    const tileBonus = metadata.bestTile * 2;
    const spaceBonus = metadata.emptyCells * 35;
    const mergeBonus = metadata.merges * 18;
    const movePenalty = metadata.moves * 2;
    const finishBonus = metadata.endedBy === "END_RUN" ? 120 : 0;

    return clampScore(metadata.tileScore + tileBonus + spaceBonus + mergeBonus + finishBonus - movePenalty, 0, 5_000);
  }

  throw new Error("Game metadata does not match the selected game.");
}

export function calculateGameReward(gameSlug: string, score: number, metadata: GameMetadata): GameReward {
  validateGameScore(gameSlug, score, metadata);

  if (gameSlug === "diamond-grid") {
    if (score >= 900) {
      return { coins: 80, tier: "high", xp: 30 };
    }

    if (score >= 500) {
      return { coins: 30, tier: "medium", xp: 15 };
    }

    return { coins: 0, tier: "low", xp: 5 };
  }

  if (gameSlug === "rocket-climb") {
    if (score >= 1_300) {
      return { coins: 70, tier: "high", xp: 25 };
    }

    if (score >= 700) {
      return { coins: 25, tier: "medium", xp: 10 };
    }

    return { coins: 0, tier: "low", xp: 5 };
  }

  if (gameSlug === "reaction-rush") {
    if (score >= 1_300) {
      return { coins: 60, tier: "high", xp: 25 };
    }

    if (score >= 700) {
      return { coins: 20, tier: "medium", xp: 10 };
    }

    return { coins: 0, tier: "low", xp: 5 };
  }

  if (gameSlug === "quiz-battle") {
    if (score >= 1_850) {
      return { coins: 65, tier: "high", xp: 25 };
    }

    if (score >= 950) {
      return { coins: 25, tier: "medium", xp: 12 };
    }

    return { coins: 0, tier: "low", xp: 5 };
  }

  if (gameSlug === "block-puzzle-2048") {
    if (score >= 3_400) {
      return { coins: 75, tier: "high", xp: 30 };
    }

    if (score >= 1_500) {
      return { coins: 30, tier: "medium", xp: 15 };
    }

    return { coins: 0, tier: "low", xp: 5 };
  }

  throw new Error("Unknown game.");
}

export function validateGameScore(gameSlug: string, score: number, metadata: GameMetadata) {
  const game = getGameDefinition(gameSlug);

  if (!game) {
    throw new Error("Unknown game.");
  }

  if (!Number.isInteger(score) || score < 0 || score > game.maxScore) {
    throw new Error("Score is outside the allowed range.");
  }

  validateGameMetadata(gameSlug, metadata);

  const expectedScore = calculateGameScore(gameSlug, metadata);

  if (score !== expectedScore) {
    throw new Error("Score does not match the submitted game details.");
  }
}

export function validateGameMetadata(gameSlug: string, metadata: GameMetadata) {
  if (gameSlug === "diamond-grid") {
    if (!isDiamondGridMetadata(metadata)) {
      throw new Error("Diamond Grid Puzzle details are invalid.");
    }

    validateDiamondGridSettings(metadata.gridSize, metadata.bombCount);

    if (
      metadata.totalTiles !== metadata.gridSize * metadata.gridSize ||
      metadata.safeTileCount !== metadata.totalTiles - metadata.bombCount ||
      metadata.diamondCount !== metadata.safeTileCount ||
      metadata.diamondsFound < 0 ||
      metadata.diamondsFound > metadata.diamondCount ||
      metadata.movesUsed < 0 ||
      metadata.movesUsed > metadata.totalTiles ||
      metadata.totalRevealed !== metadata.movesUsed ||
      metadata.totalRevealed !== metadata.revealedTiles.length ||
      metadata.accuracy < 0 ||
      metadata.accuracy > 100 ||
      metadata.clearBoard !== (metadata.endedBy === "CLEAR_BOARD") ||
      (metadata.endedBy === "BOMB" && metadata.hitBombIndex === null) ||
      (metadata.endedBy !== "BOMB" && metadata.hitBombIndex !== null) ||
      (metadata.endedBy === "END_RUN" && metadata.movesUsed < 1) ||
      (metadata.endedBy === "CLEAR_BOARD" && metadata.diamondsFound !== metadata.safeTileCount)
    ) {
      throw new Error("Diamond Grid Puzzle score details are impossible.");
    }

    if (hasDuplicateTileIndexes(metadata.revealedTiles)) {
      throw new Error("Diamond Grid Puzzle duplicate tile reveal detected.");
    }

    if (!hasTileIndexesInRange(metadata.revealedTiles, metadata.totalTiles)) {
      throw new Error("Diamond Grid Puzzle reveal details are impossible.");
    }

    const expectedAccuracy =
      metadata.movesUsed > 0 ? Math.round((metadata.diamondsFound / metadata.movesUsed) * 100) : 0;

    if (metadata.accuracy !== expectedAccuracy) {
      throw new Error("Diamond Grid Puzzle accuracy does not match the moves.");
    }

    return;
  }

  if (gameSlug === "rocket-climb") {
    if (!isRocketClimbMetadata(metadata)) {
      throw new Error("Rocket Climb details are invalid.");
    }

    if (
      metadata.altitude < 0 ||
      metadata.altitude > 1_500 ||
      metadata.combo < 0 ||
      metadata.combo > 15 ||
      (metadata.endedBy !== "END_RUN" && metadata.endedBy !== "OVERHEAT") ||
      metadata.heat < 0 ||
      metadata.heat > 100 ||
      metadata.stability < 0 ||
      metadata.stability > 100 ||
      metadata.timingBonus < 0 ||
      metadata.timingBonus > 200
    ) {
      throw new Error("Rocket Climb score details are impossible.");
    }

    if (metadata.combo > Math.floor(metadata.altitude / 100) + 3) {
      throw new Error("Rocket Climb combo is too high for the altitude.");
    }

    if (metadata.endedBy === "OVERHEAT" && metadata.heat < 95 && metadata.stability > 5) {
      throw new Error("Rocket Climb elimination details are impossible.");
    }

    return;
  }

  if (gameSlug === "reaction-rush") {
    if (!isReactionRushMetadata(metadata)) {
      throw new Error("Reaction Rush details are invalid.");
    }

    if (
      metadata.rounds !== 12 ||
      metadata.hits < 0 ||
      metadata.misses < 0 ||
      metadata.hits + metadata.misses !== metadata.rounds ||
      metadata.bestStreak < 0 ||
      metadata.bestStreak > metadata.hits ||
      metadata.averageReactionMs < 120 ||
      metadata.averageReactionMs > 1_500
    ) {
      throw new Error("Reaction Rush score details are impossible.");
    }

    return;
  }

  if (gameSlug === "quiz-battle") {
    if (!isQuizBattleMetadata(metadata)) {
      throw new Error("Quiz Battle details are invalid.");
    }

    if (
      metadata.totalQuestions < 5 ||
      metadata.totalQuestions > 10 ||
      metadata.questionsAnswered !== metadata.totalQuestions ||
      metadata.correctAnswers < 0 ||
      metadata.correctAnswers > metadata.totalQuestions ||
      metadata.bestStreak < 0 ||
      metadata.bestStreak > metadata.correctAnswers ||
      metadata.averageAnswerMs < 250 ||
      metadata.averageAnswerMs > 15_000 ||
      metadata.perfectRun !== (metadata.correctAnswers === metadata.totalQuestions)
    ) {
      throw new Error("Quiz Battle score details are impossible.");
    }

    return;
  }

  if (gameSlug === "block-puzzle-2048") {
    if (!isBlockPuzzle2048Metadata(metadata)) {
      throw new Error("Block Puzzle 2048 details are invalid.");
    }

    const emptyCells = metadata.board.filter((tile) => tile === 0).length;
    const bestTile = Math.max(...metadata.board);

    if (
      metadata.board.length !== 16 ||
      metadata.emptyCells !== emptyCells ||
      metadata.bestTile !== bestTile ||
      metadata.moves < 1 ||
      metadata.moves > 220 ||
      metadata.merges < 0 ||
      metadata.merges > metadata.moves * 4 ||
      metadata.tileScore < 0 ||
      metadata.tileScore > 6_000 ||
      (metadata.endedBy !== "END_RUN" && metadata.endedBy !== "BOARD_FULL") ||
      (metadata.endedBy === "BOARD_FULL" && metadata.emptyCells !== 0)
    ) {
      throw new Error("Block Puzzle 2048 score details are impossible.");
    }

    return;
  }

  throw new Error("Unknown game.");
}

export function isGameSlug(value: string): value is GameSlug {
  return gameCatalog.some((game) => game.slug === value);
}

export function isDiamondGridSize(value: number): value is DiamondGridSize {
  return value === 3 || value === 4 || value === 5 || value === 6;
}

export function validateDiamondGridSettings(gridSize: number, bombCount: number) {
  if (!Number.isInteger(gridSize) || !isDiamondGridSize(gridSize)) {
    throw new Error("Diamond Grid size must be 3x3, 4x4, 5x5, or 6x6.");
  }

  if (!Number.isInteger(bombCount)) {
    throw new Error("Diamond Grid hazard count must be a whole number.");
  }

  const limits = diamondGridBombLimits[gridSize];

  if (bombCount < limits.min || bombCount > limits.max) {
    throw new Error(`Diamond Grid ${gridSize}x${gridSize} requires ${limits.min}-${limits.max} hazards.`);
  }
}

export function getDefaultDiamondGridSettings(): Pick<DiamondGridSessionConfig, "bombCount" | "gridSize"> {
  return {
    bombCount: diamondGridBombLimits[4].min,
    gridSize: 4,
  };
}

export function isDiamondGridSessionConfig(value: unknown): value is DiamondGridSessionConfig {
  if (!value || typeof value !== "object") {
    return false;
  }

  const config = value as DiamondGridSessionConfig;

  return (
    isDiamondGridSize(config.gridSize) &&
    Number.isInteger(config.bombCount) &&
    Number.isInteger(config.safeTileCount) &&
    Number.isInteger(config.totalTiles) &&
    Array.isArray(config.bombIndexes) &&
    config.totalTiles === config.gridSize * config.gridSize &&
    config.safeTileCount === config.totalTiles - config.bombCount &&
    config.bombIndexes.length === config.bombCount &&
    hasUniqueTileIndexes(config.bombIndexes, config.totalTiles)
  );
}

function isDiamondGridMetadata(metadata: GameMetadata): metadata is DiamondGridMetadata {
  return (
    "accuracy" in metadata &&
    "bombCount" in metadata &&
    "clearBoard" in metadata &&
    "diamondCount" in metadata &&
    "diamondsFound" in metadata &&
    "endedBy" in metadata &&
    "gridSize" in metadata &&
    "hitBombIndex" in metadata &&
    "movesUsed" in metadata &&
    "revealedTiles" in metadata &&
    "safeTileCount" in metadata &&
    "totalTiles" in metadata &&
    "totalRevealed" in metadata &&
    (metadata.endedBy === "BOMB" || metadata.endedBy === "CLEAR_BOARD" || metadata.endedBy === "END_RUN") &&
    (metadata.hitBombIndex === null || Number.isFinite(metadata.hitBombIndex)) &&
    Object.entries(metadata).every(([key, value]) => {
      if (key === "revealedTiles") {
        return Array.isArray(value) && value.every((tile) => Number.isInteger(tile));
      }

      if (key === "endedBy") {
        return typeof value === "string";
      }

      if (key === "clearBoard") {
        return typeof value === "boolean";
      }

      if (key === "hitBombIndex") {
        return value === null || Number.isFinite(value);
      }

      return Number.isFinite(value);
    })
  );
}

function isRocketClimbMetadata(metadata: GameMetadata): metadata is RocketClimbMetadata {
  return (
    "altitude" in metadata &&
    "combo" in metadata &&
    "timingBonus" in metadata &&
    "endedBy" in metadata &&
    "heat" in metadata &&
    "stability" in metadata &&
    (metadata.endedBy === "END_RUN" || metadata.endedBy === "OVERHEAT") &&
    Object.entries(metadata).every(([key, value]) => {
      if (key === "endedBy") {
        return typeof value === "string";
      }

      return Number.isFinite(value);
    })
  );
}

function isReactionRushMetadata(metadata: GameMetadata): metadata is ReactionRushMetadata {
  return (
    "averageReactionMs" in metadata &&
    "bestStreak" in metadata &&
    "hits" in metadata &&
    "misses" in metadata &&
    "rounds" in metadata &&
    Object.values(metadata).every((value) => Number.isFinite(value))
  );
}

function isQuizBattleMetadata(metadata: GameMetadata): metadata is QuizBattleMetadata {
  return (
    "averageAnswerMs" in metadata &&
    "bestStreak" in metadata &&
    "correctAnswers" in metadata &&
    "perfectRun" in metadata &&
    "questionsAnswered" in metadata &&
    "totalQuestions" in metadata &&
    Object.entries(metadata).every(([key, value]) => {
      if (key === "perfectRun") {
        return typeof value === "boolean";
      }

      return Number.isFinite(value);
    })
  );
}

function isBlockPuzzle2048Metadata(metadata: GameMetadata): metadata is BlockPuzzle2048Metadata {
  return (
    "bestTile" in metadata &&
    "board" in metadata &&
    "boardSize" in metadata &&
    "emptyCells" in metadata &&
    "endedBy" in metadata &&
    "merges" in metadata &&
    "moves" in metadata &&
    "tileScore" in metadata &&
    metadata.boardSize === 4 &&
    (metadata.endedBy === "END_RUN" || metadata.endedBy === "BOARD_FULL") &&
    Object.entries(metadata).every(([key, value]) => {
      if (key === "board") {
        return Array.isArray(value) && value.every(isValidBlockTile);
      }

      if (key === "endedBy") {
        return typeof value === "string";
      }

      return Number.isFinite(value);
    })
  );
}

function isValidBlockTile(value: unknown) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 4096) {
    return false;
  }

  return value === 0 || (value >= 2 && (value & (value - 1)) === 0);
}

function clampScore(score: number, min: number, max: number) {
  return Math.max(min, Math.min(max, score));
}

function hasUniqueTileIndexes(indexes: number[], totalTiles: number) {
  if (!Number.isInteger(totalTiles) || totalTiles <= 0) {
    return false;
  }

  const seen = new Set<number>();

  for (const index of indexes) {
    if (!Number.isInteger(index) || index < 0 || index >= totalTiles || seen.has(index)) {
      return false;
    }

    seen.add(index);
  }

  return true;
}

function hasDuplicateTileIndexes(indexes: number[]) {
  return new Set(indexes).size !== indexes.length;
}

function hasTileIndexesInRange(indexes: number[], totalTiles: number) {
  if (!Number.isInteger(totalTiles) || totalTiles <= 0) {
    return false;
  }

  return indexes.every((index) => Number.isInteger(index) && index >= 0 && index < totalTiles);
}
