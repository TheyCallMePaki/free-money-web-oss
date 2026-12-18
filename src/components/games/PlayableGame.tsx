"use client";

import Link from "next/link";
import {
  useEffect,
  useCallback,
  useMemo,
  useRef,
  useState,
  useTransition,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BatteryCharging,
  Bomb,
  Brain,
  CheckCircle2,
  Crosshair,
  Gem,
  Gauge,
  MousePointer2,
  Play,
  Rocket,
  SlidersHorizontal,
  Sparkles,
  Target,
  Timer,
  Trophy,
  Zap,
} from "lucide-react";

import { completeGameSessionAction, revealDiamondGridTileAction, startGameSessionAction } from "@/app/games/actions";
import {
  DangerMeter,
  DifficultyMeter,
  EnergyCostBadge,
  GameHeader,
  GameResultModal,
  GameShell,
  GameStatCard,
  PlayAgainButton,
  ScoreCounter,
} from "@/components/games/GameFoundation";
import { useSound } from "@/components/sound";
import { Badge, Button, Card, ProgressBar, SectionHeader } from "@/components/ui";
import {
  calculateGameScore,
  getGameDefinition,
  type BlockPuzzle2048Metadata,
  type DiamondGridOutcome,
  type DiamondGridMetadata,
  type DiamondGridSessionConfig,
  type GameMetadata,
  type GameReward,
  type GameSlug,
  type QuizBattleMetadata,
  type ReactionRushMetadata,
  type RocketClimbMetadata,
} from "@/lib/game-rules";
import { cn } from "@/lib/utils";

type PlayableGameProps = {
  gameSlug: GameSlug;
  isAdminTest?: boolean;
  sessionId: string;
  startedAt: string;
  wallet: {
    coins: number;
    energy: number;
    energyShards: number;
    xp: number;
  };
  diamondGridConfig?: Omit<DiamondGridSessionConfig, "bombIndexes"> | null;
  shardsPerEnergy: number;
};

type CompletionResult = {
  leveledUp: boolean;
  postGame: {
    activeMissions: Array<{
      completed: boolean;
      progressPercent: number;
      progressValue: number;
      rewardPoints: number;
      targetValue: number;
      title: string;
    }>;
    levelProgress: {
      level: number;
      name: string;
      progress: number;
      xpToNextLevel: number;
    };
    pointsNeededForDailyCampaign: number;
    wallet: {
      coins: number;
      energy: number;
      energyShards: number;
      level: number;
      points: number;
      xp: number;
    };
  };
  reward: GameReward;
  score: number;
  title: string;
};

export function PlayableGame({
  diamondGridConfig,
  gameSlug,
  isAdminTest = false,
  sessionId,
  shardsPerEnergy,
  startedAt,
  wallet,
}: PlayableGameProps) {
  const game = getGameDefinition(gameSlug);
  const [score, setScore] = useState(0);
  const [status, setStatus] = useState<"STARTED" | "COMPLETED">("STARTED");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompletionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const { playSound } = useSound();

  useEffect(() => {
    playSound("energy");
    window.setTimeout(() => playSound("gameStart"), 80);
  }, [playSound]);

  if (!game) {
    return null;
  }

  function complete(metadata: GameMetadata) {
    const finalScore = calculateGameScore(gameSlug, metadata);
    setScore(finalScore);
    setError(null);

    startTransition(async () => {
      const response = await completeGameSessionAction(sessionId, finalScore, metadata);

      if (response.ok) {
        setStatus("COMPLETED");
        playSound("success");
        setResult({
          leveledUp: response.leveledUp,
          postGame: response.postGame,
          reward: response.reward,
          score: response.score,
          title: getResultTitle(gameSlug, metadata),
        });
      } else {
        playSound("fail");
        setError(response.error);
      }
    });
  }

  return (
    <GameShell>
      <GameHeader
        balances={wallet}
        status={status}
        subtitle="Complete the Challenge for Coins and XP. Mission claims handle Points separately."
        title={game.title}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <GameStatCard icon={Trophy} label="Score" value={<ScoreCounter value={score} />} />
          <GameStatCard icon={Timer} label="Started" value={new Date(startedAt).toLocaleTimeString()} />
          <GameStatCard icon={BatteryCharging} label="Energy Cost" value={<EnergyCostBadge cost={game.energyCost} />} />
        </div>
      </GameHeader>

      {error ? (
        <Card className="animate-failure-shake border-red-400/20 bg-red-500/10 p-4">
          <p className="text-sm font-semibold text-red-100">{error}</p>
        </Card>
      ) : null}

      {isAdminTest ? (
        <Card className="border-cyan-300/20 bg-cyan-300/10 p-4">
          <p className="text-sm font-semibold text-cyan-100">
            Admin test play: Energy bypass logged. No real game rewards are granted for this session.
          </p>
        </Card>
      ) : null}

      {gameSlug === "diamond-grid" ? (
        diamondGridConfig ? (
          <DiamondGridGame
            config={diamondGridConfig}
            disabled={isPending || status === "COMPLETED"}
            onComplete={complete}
            onScore={setScore}
            sessionId={sessionId}
          />
        ) : null
      ) : null}
      {gameSlug === "rocket-climb" ? (
        <RocketClimbGame disabled={isPending || status === "COMPLETED"} onComplete={complete} onScore={setScore} />
      ) : null}
      {gameSlug === "reaction-rush" ? (
        <ReactionRushGame disabled={isPending || status === "COMPLETED"} onComplete={complete} onScore={setScore} />
      ) : null}
      {gameSlug === "quiz-battle" ? (
        <QuizBattleGame disabled={isPending || status === "COMPLETED"} onComplete={complete} onScore={setScore} />
      ) : null}
      {gameSlug === "block-puzzle-2048" ? (
        <BlockPuzzle2048Game disabled={isPending || status === "COMPLETED"} onComplete={complete} onScore={setScore} />
      ) : null}

      {result ? (
        <GameResultModal
          activeMissions={result.postGame.activeMissions}
          actions={
            <>
              <Link className="block" href="/games">
                <Button className="w-full" variant="secondary">
                  <Play className="size-4" />
                  Try Another Game
                </Button>
              </Link>
              {result.postGame.wallet.energy > 0 || isAdminTest ? (
                <form action={startGameSessionAction}>
                  <input name="gameSlug" type="hidden" value={gameSlug} />
                  {gameSlug === "diamond-grid" && diamondGridConfig ? (
                    <>
                      <input name="gridSize" type="hidden" value={diamondGridConfig.gridSize} />
                      <input name="bombCount" type="hidden" value={diamondGridConfig.bombCount} />
                    </>
                  ) : null}
                  <PlayAgainButton type="submit" />
                </form>
              ) : (
                <div className="space-y-2 sm:col-span-2">
                  <Link className="block" href="/store/energy">
                    <Button className="w-full" sound="energyRefill" variant="secondary">
                      <BatteryCharging className="size-4" />
                      Refill Energy
                    </Button>
                  </Link>
                  <p className="text-center text-xs text-zinc-500">
                    Energy Shards refill Energy so you can keep playing. You have {result.postGame.wallet.energyShards} Energy Shards.
                    {` ${shardsPerEnergy} Energy Shards refill 1 Energy for playtime only.`}
                  </p>
                </div>
              )}
              {result.postGame.wallet.energy === 1 && !isAdminTest ? (
                <Link className="block sm:col-span-2" href="/store/energy">
                  <Button className="w-full" sound="energyRefill" variant="secondary">
                    <BatteryCharging className="size-4" />
                    More Playtime
                  </Button>
                </Link>
              ) : null}
            </>
          }
          coins={result.reward.coins}
          energyLeft={result.postGame.wallet.energy}
          levelProgress={result.postGame.levelProgress}
          leveledUp={result.leveledUp}
          open
          pointsNeededForDailyCampaign={result.postGame.pointsNeededForDailyCampaign}
          score={result.score}
          title={result.title}
          xp={result.reward.xp}
        />
      ) : null}
    </GameShell>
  );
}

function DiamondGridGame({
  config,
  disabled,
  onComplete,
  onScore,
  sessionId,
}: {
  config: Omit<DiamondGridSessionConfig, "bombIndexes">;
  disabled: boolean;
  onComplete: (metadata: DiamondGridMetadata) => void;
  onScore: (score: number) => void;
  sessionId: string;
}) {
  const [revealedTiles, setRevealedTiles] = useState<number[]>([]);
  const [safeRevealedTiles, setSafeRevealedTiles] = useState<number[]>([]);
  const [hitBombIndex, setHitBombIndex] = useState<number | null>(null);
  const [pendingTile, setPendingTile] = useState<number | null>(null);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<DiamondGridOutcome | null>(null);
  const revealedSet = useMemo(() => new Set(revealedTiles), [revealedTiles]);
  const safeRevealedSet = useMemo(() => new Set(safeRevealedTiles), [safeRevealedTiles]);
  const diamondsFound = safeRevealedTiles.length;
  const movesUsed = revealedTiles.length;
  const accuracy = movesUsed > 0 ? Math.round((diamondsFound / movesUsed) * 100) : 0;
  const progress = (diamondsFound / config.safeTileCount) * 100;
  const isEnded = Boolean(outcome);
  const { playSound } = useSound();
  const buildMetadata = useCallback((
    endedBy: DiamondGridOutcome,
    tiles: number[],
    hitBombIndex: number | null = null,
    safeTiles = safeRevealedTiles,
  ): DiamondGridMetadata => {
    const found = safeTiles.length;
    const moveCount = tiles.length;

    return {
      accuracy: moveCount > 0 ? Math.round((found / moveCount) * 100) : 0,
      bombCount: config.bombCount,
      clearBoard: endedBy === "CLEAR_BOARD",
      diamondCount: config.safeTileCount,
      diamondsFound: found,
      endedBy,
      gridSize: config.gridSize,
      hitBombIndex,
      movesUsed: moveCount,
      revealedTiles: tiles,
      safeTileCount: config.safeTileCount,
      totalRevealed: moveCount,
      totalTiles: config.totalTiles,
    };
  }, [config.bombCount, config.gridSize, config.safeTileCount, config.totalTiles, safeRevealedTiles]);

  useEffect(() => {
    if (movesUsed > 0) {
      onScore(calculateGameScore("diamond-grid", buildMetadata(outcome ?? "END_RUN", revealedTiles)));
    }
  }, [buildMetadata, movesUsed, onScore, outcome, revealedTiles]);

  async function reveal(index: number) {
    if (disabled || isEnded || revealedSet.has(index) || pendingTile !== null) {
      return;
    }

    setPendingTile(index);
    setRevealError(null);

    const response = await revealDiamondGridTileAction(sessionId, index);

    setPendingTile(null);

    if (!response.ok) {
      setRevealError(response.error);
      playSound("fail");
      return;
    }

    const nextRevealed = response.result.revealedTiles;
    const nextSafeRevealed =
      response.result.tileType === "DIAMOND"
        ? [...safeRevealedTiles, response.result.tileIndex]
        : safeRevealedTiles;

    setRevealedTiles(nextRevealed);
    setSafeRevealedTiles(nextSafeRevealed);
    playSound("tileReveal");

    if (response.result.outcome === "BOMB") {
      setOutcome("BOMB");
      setHitBombIndex(response.result.hitBombIndex);
      playSound("warning");
      window.setTimeout(() => playSound("fail"), 90);
      onComplete(buildMetadata("BOMB", nextRevealed, response.result.hitBombIndex, nextSafeRevealed));
      return;
    }

    if (response.result.outcome === "CLEAR_BOARD") {
      setOutcome("CLEAR_BOARD");
      playSound("clearBoard");
      onComplete(buildMetadata("CLEAR_BOARD", nextRevealed, null, nextSafeRevealed));
      return;
    }

    playSound("diamond");
  }

  function endRun() {
    if (disabled || isEnded || movesUsed === 0) {
      return;
    }

    setOutcome("END_RUN");
    playSound("secureReward");
    onComplete(buildMetadata("END_RUN", revealedTiles));
  }

  const columnsClass = {
    3: "grid-cols-3",
    4: "grid-cols-4",
    5: "grid-cols-5",
    6: "grid-cols-6",
  }[config.gridSize];

  return (
    <Card className="overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-300/80 to-transparent" />
      <SectionHeader
        description="Reveal diamonds one tile at a time. A hazard tile ends the run; End Run secures the current Coins and XP."
        title="Diamond Grid Puzzle"
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <GameStatCard icon={SlidersHorizontal} label="Grid" value={`${config.gridSize}x${config.gridSize}`} />
            <GameStatCard icon={Bomb} label="Hazards" value={config.bombCount} />
            <GameStatCard icon={Gem} label="Diamonds" value={`${diamondsFound}/${config.safeTileCount}`} />
          </div>
          <div
            className={cn(
              "grid aspect-square max-h-[38rem] min-h-[18rem] w-full gap-1.5 rounded-lg border border-white/10 bg-black/35 p-2 shadow-[inset_0_0_50px_rgba(239,68,68,0.08)] sm:gap-2 sm:p-3",
              columnsClass,
              outcome === "BOMB" && "animate-failure-shake border-red-300/40",
              outcome === "CLEAR_BOARD" && "animate-success-glow border-cyan-300/40",
            )}
          >
            {Array.from({ length: config.totalTiles }, (_, index) => {
              const isRevealed = revealedSet.has(index);
              const isSafeReveal = safeRevealedSet.has(index);
              const showBomb = outcome === "BOMB" && hitBombIndex === index;
              const isPendingTile = pendingTile === index;

              return (
                <button
                  aria-label={`Reveal tile ${index + 1}`}
                  className={cn(
                    "relative flex min-h-10 items-center justify-center overflow-hidden rounded-md border text-sm font-black transition duration-200 active:scale-95",
                    isSafeReveal
                      ? "animate-tile-flip border-cyan-300/45 bg-cyan-400/15 text-cyan-100 shadow-[0_0_22px_rgba(34,211,238,0.16)]"
                      : "border-red-400/20 bg-red-500/10 text-red-100 hover:-translate-y-0.5 hover:bg-red-500/20",
                    showBomb && "animate-bomb-pop border-red-300/70 bg-red-500/25 text-red-50 shadow-[0_0_30px_rgba(248,113,113,0.2)]",
                    isPendingTile && "animate-pulse border-cyan-300/45",
                    isEnded && !isRevealed && !showBomb && "opacity-55 hover:translate-y-0 hover:bg-red-500/10",
                  )}
                  disabled={disabled || isEnded || isRevealed || pendingTile !== null}
                  key={index}
                  onClick={() => reveal(index)}
                  type="button"
                >
                  <span className="absolute inset-0 bg-[radial-gradient(circle_at_35%_20%,rgba(255,255,255,0.12),transparent_36%)]" />
                  <span className="relative">
                    {showBomb ? <Bomb className="size-5" /> : isSafeReveal ? <Gem className="size-5" /> : ""}
                  </span>
                </button>
              );
            })}
          </div>
          {revealError ? (
            <div className="rounded-md border border-red-400/20 bg-red-500/10 p-3 text-sm font-semibold text-red-100">
              {revealError}
            </div>
          ) : null}
        </div>
        <GameSidePanel
          actionDisabled={disabled || isEnded || movesUsed === 0}
          actionLabel="End Run"
          onAction={endRun}
          stats={[
            ["Diamonds Found", `${diamondsFound}/${config.safeTileCount}`],
            ["Moves", `${movesUsed}`],
            ["Accuracy", `${accuracy}%`],
            ["Status", outcome ? formatDiamondGridOutcome(outcome) : "In Play"],
          ]}
        >
          <DifficultyMeter label="Board Progress" value={progress} />
          <DangerMeter label="Hazard Density" value={(config.bombCount / config.totalTiles) * 100} />
          {outcome === "CLEAR_BOARD" ? (
            <div className="rounded-md border border-cyan-300/20 bg-cyan-400/[0.08] p-3 text-sm font-semibold text-cyan-100">
              <CheckCircle2 className="mr-2 inline size-4" />
              Clear-board bonus secured.
            </div>
          ) : null}
        </GameSidePanel>
      </div>
    </Card>
  );
}

function formatDiamondGridOutcome(outcome: DiamondGridOutcome) {
  if (outcome === "CLEAR_BOARD") {
    return "Clear Board";
  }

  if (outcome === "END_RUN") {
    return "Reward Secured";
  }

  return "Eliminated";
}

function getResultTitle(gameSlug: GameSlug, metadata: GameMetadata) {
  if (gameSlug === "rocket-climb") {
    return (metadata as RocketClimbMetadata).endedBy === "OVERHEAT" ? "Run Ended" : "Secure Reward";
  }

  if (gameSlug === "reaction-rush") {
    return "Rush Complete";
  }

  if (gameSlug === "quiz-battle") {
    return (metadata as QuizBattleMetadata).perfectRun ? "Perfect Quiz Run" : "Quiz Complete";
  }

  if (gameSlug === "block-puzzle-2048") {
    return (metadata as BlockPuzzle2048Metadata).endedBy === "BOARD_FULL" ? "Board Complete" : "Run Recorded";
  }

  if (gameSlug !== "diamond-grid") {
    return "Challenge Complete";
  }

  const outcome = (metadata as DiamondGridMetadata).endedBy;

  if (outcome === "CLEAR_BOARD") {
    return "Board Cleared";
  }

  if (outcome === "BOMB") {
    return "Run Ended";
  }

  return "Secure Reward";
}

function RocketClimbGame({
  disabled,
  onComplete,
  onScore,
}: {
  disabled: boolean;
  onComplete: (metadata: RocketClimbMetadata) => void;
  onScore: (score: number) => void;
}) {
  const maxAltitude = 1_500;
  const [altitude, setAltitude] = useState(0);
  const [heat, setHeat] = useState(12);
  const [stability, setStability] = useState(92);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [running, setRunning] = useState(true);
  const [stabilizeCount, setStabilizeCount] = useState(0);
  const [outcome, setOutcome] = useState<RocketClimbMetadata["endedBy"] | null>(null);
  const [completed, setCompleted] = useState(false);
  const completedRef = useRef(false);
  const warningPlayedRef = useRef(false);
  const { playSound } = useSound();
  const idealAltitude = 1_120;
  const combo = Math.min(15, Math.floor(altitude / 140) + Math.min(3, Math.floor(stabilizeCount / 4)));
  const timingBonus = Math.max(0, Math.round(200 - Math.abs(idealAltitude - altitude) / 2.8));
  const danger = Math.max(heat, 100 - stability);
  const metadata = useMemo<RocketClimbMetadata>(() => ({
    altitude: Math.round(altitude),
    combo,
    endedBy: outcome ?? "END_RUN",
    heat: Math.round(heat),
    stability: Math.round(stability),
    timingBonus,
  }), [altitude, combo, heat, outcome, stability, timingBonus]);

  useEffect(() => {
    if (!running || disabled) {
      return;
    }

    const interval = window.setInterval(() => {
      setAltitude((value) => {
        const climbRate = 20 + Math.min(14, Math.floor(value / 260)) + Math.floor(combo / 4);
        return Math.min(maxAltitude, value + climbRate);
      });
      setHeat((value) => Math.min(100, value + 1.45 + altitude / 1_350));
      setStability((value) => Math.max(0, value - 0.75 - heat / 185));
      setElapsedMs((value) => value + 120);
    }, 120);

    return () => window.clearInterval(interval);
  }, [altitude, combo, disabled, heat, running]);

  useEffect(() => {
    onScore(calculateGameScore("rocket-climb", metadata));
  }, [metadata, onScore]);

  useEffect(() => {
    if (danger >= 74 && !warningPlayedRef.current) {
      warningPlayedRef.current = true;
      playSound("warning");
    }
  }, [danger, playSound]);

  useEffect(() => {
    if (disabled || completedRef.current || (heat < 100 && stability > 0)) {
      return;
    }

    completedRef.current = true;
    setCompleted(true);
    setRunning(false);
    setOutcome("OVERHEAT");
    playSound("fail");
    onComplete({
      ...metadata,
      endedBy: "OVERHEAT",
      heat: Math.max(95, Math.round(heat)),
      stability: Math.max(0, Math.round(stability)),
    });
  }, [disabled, heat, metadata, onComplete, playSound, stability]);

  function stabilizeBurn() {
    if (disabled || completedRef.current || !running) {
      return;
    }

    setStabilizeCount((value) => value + 1);
    setHeat((value) => Math.max(0, value - 6));
    setStability((value) => Math.min(100, value + 12));
    playSound(heat >= 72 ? "success" : "click");
  }

  function endRun() {
    if (disabled || completedRef.current || altitude < 180) {
      return;
    }

    completedRef.current = true;
    setCompleted(true);
    setRunning(false);
    setOutcome("END_RUN");
    playSound("secureReward");
    onComplete({ ...metadata, endedBy: "END_RUN" });
  }

  return (
    <Card className="overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-200/70 to-transparent" />
      <SectionHeader
        description="Launch, manage heat, and End Run before the rocket overheats. Rewards are Coins and XP only."
        title="Rocket Climb"
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
        <div
          className={cn(
            "relative min-h-[28rem] overflow-hidden rounded-lg border border-white/10 bg-[linear-gradient(180deg,rgba(14,116,144,0.18),rgba(127,29,29,0.24),rgba(0,0,0,0.34))] shadow-[inset_0_0_70px_rgba(239,68,68,0.08)]",
            outcome === "OVERHEAT" && "animate-failure-shake border-red-300/50",
          )}
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_15%,rgba(34,211,238,0.16),transparent_32%),radial-gradient(circle_at_50%_92%,rgba(239,68,68,0.22),transparent_34%)]" />
          <div className="absolute inset-x-10 bottom-8 top-8 rounded-full border border-white/10" />
          <div className="absolute left-1/2 top-7 h-[78%] w-px -translate-x-1/2 bg-gradient-to-b from-cyan-200/35 via-white/10 to-red-300/30" />
          <div className="absolute inset-x-8 bottom-16 h-20 rounded-full bg-red-500/10 blur-2xl" />
          <div
            className={cn(
              "absolute left-1/2 flex size-20 -translate-x-1/2 items-center justify-center rounded-full border border-cyan-300/35 bg-cyan-400/15 text-cyan-100 shadow-[0_0_40px_rgba(34,211,238,0.28)] transition-all duration-150",
              running && "animate-rocket-bob",
              danger >= 78 && "border-red-300/60 bg-red-500/20 text-red-50 shadow-[0_0_48px_rgba(239,68,68,0.32)]",
            )}
            style={{ bottom: `${Math.min(82, 7 + (altitude / maxAltitude) * 75)}%` }}
          >
            <Rocket className="size-8" />
            <span className="absolute -bottom-8 h-10 w-5 rounded-full bg-gradient-to-b from-cyan-200 via-red-400 to-transparent blur-[1px]" />
          </div>
          <div className="absolute left-4 top-4 rounded-md border border-white/10 bg-black/40 px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Altitude</p>
            <p className="text-2xl font-black tabular-nums text-white">{Math.round(altitude)}m</p>
          </div>
          <div className="absolute bottom-4 left-4 right-4 space-y-2">
            <ProgressBar tone="cyan" value={(altitude / maxAltitude) * 100} />
            <div className="grid grid-cols-2 gap-2">
              <Button disabled={disabled || completed || !running} onClick={stabilizeBurn} type="button" variant="secondary">
                <Activity className="size-4" />
                Stabilize
              </Button>
              <Button disabled={disabled || completed || altitude < 180} onClick={endRun} type="button">
                <Gauge className="size-4" />
                End Run
              </Button>
            </div>
          </div>
        </div>
        <GameSidePanel
          actionDisabled={disabled || completed || altitude < 180}
          actionLabel="End Run"
          onAction={endRun}
          stats={[
            ["Altitude", `${Math.round(altitude)}m`],
            ["Heat", `${Math.round(heat)}%`],
            ["Stability", `${Math.round(stability)}%`],
            ["Combo", `${combo}`],
            ["Time", `${(elapsedMs / 1_000).toFixed(1)}s`],
          ]}
        >
          <DangerMeter label="Heat Risk" value={danger} />
          <DifficultyMeter label="Timing Window" value={(timingBonus / 200) * 100} />
          <div className="rounded-md border border-white/10 bg-black/25 p-3 text-sm text-zinc-300">
            {danger >= 80 ? "End Run or stabilize now." : "Keep heat low, then secure the run near peak timing."}
          </div>
        </GameSidePanel>
      </div>
    </Card>
  );
}

type ReactionTarget = {
  label: string;
  tone: string;
};

const reactionPromptTargets: ReactionTarget[] = [
  { label: "Pulse", tone: "border-red-300/60 bg-red-500/25 text-red-50 shadow-[0_0_28px_rgba(239,68,68,0.2)]" },
  { label: "Spark", tone: "border-cyan-300/60 bg-cyan-400/20 text-cyan-50 shadow-[0_0_28px_rgba(34,211,238,0.18)]" },
  { label: "Flash", tone: "border-fuchsia-300/55 bg-fuchsia-500/18 text-fuchsia-50 shadow-[0_0_28px_rgba(217,70,239,0.16)]" },
  { label: "Surge", tone: "border-amber-200/60 bg-amber-300/14 text-amber-50 shadow-[0_0_24px_rgba(252,211,77,0.14)]" },
];

function ReactionRushGame({
  disabled,
  onComplete,
  onScore,
}: {
  disabled: boolean;
  onComplete: (metadata: ReactionRushMetadata) => void;
  onScore: (score: number) => void;
}) {
  const totalRounds = 12;
  const [round, setRound] = useState(1);
  const [target, setTarget] = useState(() => Math.floor(Math.random() * reactionPromptTargets.length));
  const [ready, setReady] = useState(false);
  const [feedback, setFeedback] = useState<"hit" | "miss" | null>(null);
  const promptStartedAt = useRef(0);
  const completedRef = useRef(false);
  const [completed, setCompleted] = useState(false);
  const [reactionTimes, setReactionTimes] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const { playSound } = useSound();
  const hits = reactionTimes.length;
  const attempts = hits + misses;
  const finished = attempts >= totalRounds;
  const averageReactionMs = hits > 0 ? Math.round(reactionTimes.reduce((sum, value) => sum + value, 0) / hits) : 1_500;
  const accuracy = attempts > 0 ? Math.round((hits / attempts) * 100) : 100;
  const metadata = useMemo<ReactionRushMetadata>(
    () => ({
      averageReactionMs,
      bestStreak,
      hits,
      misses,
      rounds: totalRounds,
    }),
    [averageReactionMs, bestStreak, hits, misses],
  );

  const advanceRound = useCallback(() => {
    setReady(false);

    if (round >= totalRounds) {
      return;
    }

    window.setTimeout(() => {
      setFeedback(null);
      setRound((value) => value + 1);
      setTarget((previousTarget) => {
        const next = Math.floor(Math.random() * (reactionPromptTargets.length - 1));
        return next >= previousTarget ? next + 1 : next;
      });
    }, 220);
  }, [round, totalRounds]);

  useEffect(() => {
    onScore(calculateGameScore("reaction-rush", metadata));
  }, [metadata, onScore]);

  useEffect(() => {
    if (disabled || finished) {
      return;
    }

    const delay = 360 + Math.floor(Math.random() * 260);
    const timer = window.setTimeout(() => {
      setReady(true);
      promptStartedAt.current = performance.now();
      playSound("tileReveal");
    }, delay);

    return () => window.clearTimeout(timer);
  }, [disabled, finished, playSound, round]);

  useEffect(() => {
    if (disabled || finished || !ready) {
      return;
    }

    const timer = window.setTimeout(() => {
      playSound("warning");
      setFeedback("miss");
      setMisses((value) => value + 1);
      setStreak(0);
      advanceRound();
    }, 1_350);

    return () => window.clearTimeout(timer);
  }, [advanceRound, disabled, finished, playSound, ready]);

  function choose(index: number, event: MouseEvent<HTMLButtonElement>) {
    if (disabled || finished || !ready) {
      return;
    }

    const isHit = index === target;

    if (isHit) {
      playSound("success");
      const reaction = Math.max(
        120,
        Math.min(1_500, promptStartedAt.current ? event.timeStamp - promptStartedAt.current : 500),
      );
      const nextStreak = streak + 1;
      setFeedback("hit");
      setReactionTimes((values) => [...values, reaction]);
      setStreak(nextStreak);
      setBestStreak((value) => Math.max(value, nextStreak));
    } else {
      playSound("fail");
      setFeedback("miss");
      setMisses((value) => value + 1);
      setStreak(0);
    }

    advanceRound();
  }

  function completeRush() {
    if (disabled || completedRef.current || !finished) {
      return;
    }

    completedRef.current = true;
    setCompleted(true);
    playSound("secureReward");
    onComplete(metadata);
  }

  const activeTarget = reactionPromptTargets[target];

  return (
    <Card className="overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-300/80 to-transparent" />
      <SectionHeader
        description="React through 12 short rounds. Speed, accuracy, and combo build Coins and XP only."
        title="Reaction Rush"
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-4">
          <div
            className={cn(
              "relative flex min-h-32 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-black/35 p-4 text-center",
              feedback === "hit" && "animate-success-glow border-cyan-300/35",
              feedback === "miss" && "animate-failure-shake border-red-300/45",
            )}
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.14),transparent_52%)]" />
            <div className="relative">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-zinc-500">
                Round {Math.min(totalRounds, attempts + 1)} / {totalRounds}
              </p>
              <div className="mt-3 flex items-center justify-center gap-3 text-3xl font-black text-white sm:text-4xl">
                {ready && !finished ? <Target className="size-8 text-red-200" /> : <Timer className="size-8 text-zinc-500" />}
                {finished ? "Rush Complete" : ready ? activeTarget.label : "Get Ready"}
              </div>
              <p className="mt-3 text-sm text-zinc-400">
                {finished ? "Record the run to collect Coins and XP." : ready ? "Tap the matching panel." : "Wait for the prompt."}
              </p>
            </div>
          </div>
          <div className="grid min-h-[22rem] grid-cols-2 gap-3">
            {reactionPromptTargets.map((item, index) => (
              <button
                className={cn(
                  "flex min-h-32 flex-col items-center justify-center gap-3 rounded-lg border text-lg font-black transition duration-150 active:scale-95",
                  ready && index === target && !finished
                    ? item.tone
                    : "border-white/10 bg-white/[0.04] text-zinc-400 hover:border-red-300/30 hover:bg-red-500/10",
                  !ready && !finished && "opacity-70",
                )}
                disabled={disabled || finished || !ready}
                key={item.label}
                onClick={(event) => choose(index, event)}
                type="button"
              >
                {index === 0 ? <MousePointer2 className="size-6" /> : null}
                {index === 1 ? <Zap className="size-6" /> : null}
                {index === 2 ? <Sparkles className="size-6" /> : null}
                {index === 3 ? <Crosshair className="size-6" /> : null}
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <GameSidePanel
          actionDisabled={disabled || completed || !finished}
          actionLabel="Complete Rush"
          onAction={completeRush}
          stats={[
            ["Round", `${Math.min(totalRounds, attempts + 1)}/${totalRounds}`],
            ["Hits", `${hits}`],
            ["Accuracy", `${accuracy}%`],
            ["Combo", `${streak}`],
            ["Avg Speed", `${averageReactionMs}ms`],
          ]}
        >
          <DifficultyMeter label="Rush Progress" value={Math.min(100, (attempts / totalRounds) * 100)} />
          <DangerMeter label="Miss Pressure" value={Math.min(100, (misses / totalRounds) * 100)} />
          <div className="rounded-md border border-white/10 bg-black/25 p-3 text-sm text-zinc-300">
            Best combo: <span className="font-black text-white">{bestStreak}</span>
          </div>
        </GameSidePanel>
      </div>
    </Card>
  );
}

const quizQuestions = [
  {
    answer: 1,
    options: ["12", "16", "18", "20"],
    prompt: "A 4x4 board has how many tiles?",
  },
  {
    answer: 2,
    options: ["Energy", "Coins", "XP", "Energy Shards"],
    prompt: "Which unit tracks level progression?",
  },
  {
    answer: 0,
    options: ["Five", "Three", "One", "Ten"],
    prompt: "How many correct answers are needed for a perfect 5-question mini run?",
  },
  {
    answer: 3,
    options: ["2", "4", "6", "8"],
    prompt: "What is 64 divided by 8?",
  },
  {
    answer: 1,
    options: ["12", "15", "18", "21"],
    prompt: "A player scores 3 rounds worth 5 each. What is the total?",
  },
  {
    answer: 2,
    options: ["Coins", "Points", "Energy", "XP"],
    prompt: "Which unit is spent to start active games?",
  },
  {
    answer: 0,
    options: ["100", "80", "60", "40"],
    prompt: "What percentage is 4 correct answers out of 4?",
  },
] as const;

function QuizBattleGame({
  disabled,
  onComplete,
  onScore,
}: {
  disabled: boolean;
  onComplete: (metadata: QuizBattleMetadata) => void;
  onScore: (score: number) => void;
}) {
  const minRecordMs = 4_200;
  const totalQuestions = quizQuestions.length;
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [answerTimes, setAnswerTimes] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<"correct" | "miss" | null>(null);
  const [completed, setCompleted] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const answered = answers.length;
  const correctAnswers = answers.filter(Boolean).length;
  const bestStreak = getBestBooleanStreak(answers);
  const currentStreak = getCurrentBooleanStreak(answers);
  const averageAnswerMs =
    answerTimes.length > 0 ? Math.round(answerTimes.reduce((sum, value) => sum + value, 0) / answerTimes.length) : 15_000;
  const finished = answered >= totalQuestions;
  const readyToRecord = finished && elapsedMs >= minRecordMs;
  const promptStartedAt = useRef(0);
  const completedRef = useRef(false);
  const { playSound } = useSound();
  const metadata = useMemo<QuizBattleMetadata>(
    () => ({
      averageAnswerMs: Math.max(250, Math.min(15_000, averageAnswerMs)),
      bestStreak,
      correctAnswers,
      perfectRun: correctAnswers === totalQuestions,
      questionsAnswered: totalQuestions,
      totalQuestions,
    }),
    [averageAnswerMs, bestStreak, correctAnswers, totalQuestions],
  );

  useEffect(() => {
    const interval = window.setInterval(() => setElapsedMs((value) => value + 100), 100);
    promptStartedAt.current = performance.now();

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (finished) {
      onScore(calculateGameScore("quiz-battle", metadata));
    }
  }, [finished, metadata, onScore]);

  function chooseOption(index: number, event: MouseEvent<HTMLButtonElement>) {
    if (disabled || finished) {
      return;
    }

    const question = quizQuestions[questionIndex];
    const correct = index === question.answer;
    const reactionMs = Math.max(
      250,
      Math.min(15_000, promptStartedAt.current ? event.timeStamp - promptStartedAt.current : 650),
    );
    const nextAnswers = [...answers, correct];
    const lastQuestion = nextAnswers.length >= totalQuestions;

    setAnswers(nextAnswers);
    setAnswerTimes((values) => [...values, reactionMs]);
    setFeedback(correct ? "correct" : "miss");
    playSound(correct ? "success" : "fail");

    window.setTimeout(() => {
      setFeedback(null);

      if (!lastQuestion) {
        setQuestionIndex((value) => value + 1);
        promptStartedAt.current = performance.now();
      }
    }, 320);
  }

  function completeQuiz() {
    if (disabled || completedRef.current || !readyToRecord) {
      return;
    }

    completedRef.current = true;
    setCompleted(true);
    playSound("secureReward");
    onComplete(metadata);
  }

  const activeQuestion = quizQuestions[Math.min(questionIndex, totalQuestions - 1)];
  const accuracy = answered > 0 ? Math.round((correctAnswers / answered) * 100) : 0;
  const progress = (answered / totalQuestions) * 100;

  return (
    <Card className="overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-300/80 to-transparent" />
      <SectionHeader
        description="Answer 5 to 10 questions. Correct answers, speed, and streaks reward Coins and XP only."
        title="Quiz Battle"
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-4">
          <div
            className={cn(
              "relative overflow-hidden rounded-lg border border-white/10 bg-black/35 p-5",
              feedback === "correct" && "animate-success-glow border-cyan-300/35",
              feedback === "miss" && "animate-failure-shake border-red-300/45",
            )}
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(239,68,68,0.13),transparent_42%)]" />
            <div className="relative">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Badge tone="red">
                  Question {Math.min(answered + 1, totalQuestions)} / {totalQuestions}
                </Badge>
                <Badge tone="cyan">
                  <Brain className="mr-1 size-3" />
                  {accuracy}% Accuracy
                </Badge>
              </div>
              <h2 className="mt-5 min-h-20 text-2xl font-black leading-tight text-white sm:text-3xl">
                {finished ? "Quiz run ready to record." : activeQuestion.prompt}
              </h2>
              <ProgressBar className="mt-5" tone="cyan" value={progress} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {activeQuestion.options.map((option, index) => (
              <button
                className={cn(
                  "min-h-20 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3 text-left text-base font-black text-white transition duration-150 hover:border-red-300/35 hover:bg-red-500/10 active:scale-[0.98]",
                  feedback && index === activeQuestion.answer && "border-cyan-300/50 bg-cyan-400/15 text-cyan-50",
                  feedback === "miss" && index !== activeQuestion.answer && "opacity-60",
                )}
                disabled={disabled || finished || Boolean(feedback)}
                key={option}
                onClick={(event) => chooseOption(index, event)}
                type="button"
              >
                <span className="mr-3 inline-flex size-7 items-center justify-center rounded-md border border-red-300/20 bg-red-500/10 text-sm text-red-100">
                  {String.fromCharCode(65 + index)}
                </span>
                {option}
              </button>
            ))}
          </div>
        </div>
        <GameSidePanel
          actionDisabled={disabled || completed || !readyToRecord}
          actionLabel={readyToRecord ? "Record Run" : "Record Soon"}
          onAction={completeQuiz}
          stats={[
            ["Answered", `${answered}/${totalQuestions}`],
            ["Correct", `${correctAnswers}`],
            ["Best Streak", `${bestStreak}`],
            ["Current Streak", `${currentStreak}`],
            ["Avg Speed", `${Math.round(averageAnswerMs)}ms`],
          ]}
        >
          <DifficultyMeter label="Quiz Progress" value={progress} />
          <DangerMeter label="Miss Pressure" value={Math.min(100, ((answered - correctAnswers) / totalQuestions) * 100)} />
          <div className="rounded-md border border-white/10 bg-black/25 p-3 text-sm text-zinc-300">
            {finished
              ? readyToRecord
                ? "Record this run for Coins and XP."
                : "Hold for server timing validation."
              : "Speed matters, but accuracy carries the run."}
          </div>
        </GameSidePanel>
      </div>
    </Card>
  );
}

type BlockDirection = "down" | "left" | "right" | "up";
type BlockMoveResult = {
  board: number[];
  changed: boolean;
  merges: number;
  scoreDelta: number;
};

const directionIcons = {
  down: ArrowDown,
  left: ArrowLeft,
  right: ArrowRight,
  up: ArrowUp,
};

function BlockPuzzle2048Game({
  disabled,
  onComplete,
  onScore,
}: {
  disabled: boolean;
  onComplete: (metadata: BlockPuzzle2048Metadata) => void;
  onScore: (score: number) => void;
}) {
  const minRecordMs = 5_200;
  const [board, setBoard] = useState(() => addRandomBlock(addRandomBlock(createEmptyBlockBoard())));
  const [tileScore, setTileScore] = useState(0);
  const [moves, setMoves] = useState(0);
  const [merges, setMerges] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [lastMove, setLastMove] = useState<BlockDirection | null>(null);
  const completedRef = useRef(false);
  const { playSound } = useSound();
  const emptyCells = board.filter((tile) => tile === 0).length;
  const bestTile = Math.max(...board);
  const boardFull = emptyCells === 0 && !canMoveBlockBoard(board);
  const readyToRecord = moves > 0 && elapsedMs >= minRecordMs;
  const metadata = useMemo<BlockPuzzle2048Metadata>(
    () => ({
      bestTile,
      board,
      boardSize: 4,
      emptyCells,
      endedBy: boardFull ? "BOARD_FULL" : "END_RUN",
      merges,
      moves,
      tileScore,
    }),
    [bestTile, board, boardFull, emptyCells, merges, moves, tileScore],
  );

  useEffect(() => {
    const interval = window.setInterval(() => setElapsedMs((value) => value + 100), 100);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (moves > 0) {
      onScore(calculateGameScore("block-puzzle-2048", metadata));
    }
  }, [metadata, moves, onScore]);

  function move(direction: BlockDirection) {
    if (disabled || completed || boardFull) {
      return;
    }

    const result = moveBlockBoard(board, direction);

    if (!result.changed) {
      playSound("warning");
      return;
    }

    setBoard(addRandomBlock(result.board));
    setTileScore((value) => value + result.scoreDelta);
    setMoves((value) => value + 1);
    setMerges((value) => value + result.merges);
    setLastMove(direction);
    playSound(result.merges > 0 ? "success" : "tileReveal");
  }

  function completeBlockRun() {
    if (disabled || completedRef.current || !readyToRecord) {
      return;
    }

    completedRef.current = true;
    setCompleted(true);
    playSound("secureReward");
    onComplete(metadata);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const direction = keyToBlockDirection(event.key);

    if (!direction) {
      return;
    }

    event.preventDefault();
    move(direction);
  }

  return (
    <Card className="overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-200/70 to-transparent" />
      <SectionHeader
        description="Slide blocks into matching values. End Run records Coins and XP only after server validation."
        title="Block Puzzle 2048"
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-4">
          <div
            className="grid aspect-square max-h-[38rem] min-h-[18rem] w-full grid-cols-4 gap-2 rounded-lg border border-white/10 bg-black/35 p-2 shadow-[inset_0_0_60px_rgba(34,211,238,0.08)] outline-none sm:gap-3 sm:p-3"
            onKeyDown={handleKeyDown}
            tabIndex={0}
          >
            {board.map((tile, index) => (
              <div
                className={cn(
                  "flex min-h-12 items-center justify-center rounded-md border text-xl font-black tabular-nums transition duration-150 sm:text-3xl",
                  tile === 0
                    ? "border-white/10 bg-white/[0.035] text-transparent"
                    : "border-red-300/25 bg-red-500/12 text-white shadow-[0_0_24px_rgba(239,68,68,0.12)]",
                  tile >= 128 && "border-cyan-300/35 bg-cyan-400/15 text-cyan-50",
                  tile >= 512 && "border-amber-200/45 bg-amber-300/15 text-amber-50",
                )}
                key={`${index}-${tile}`}
              >
                {tile || ""}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div />
            <MoveButton direction="up" disabled={disabled || completed || boardFull} onMove={move} />
            <div />
            <MoveButton direction="left" disabled={disabled || completed || boardFull} onMove={move} />
            <MoveButton direction="down" disabled={disabled || completed || boardFull} onMove={move} />
            <MoveButton direction="right" disabled={disabled || completed || boardFull} onMove={move} />
          </div>
        </div>
        <GameSidePanel
          actionDisabled={disabled || completed || !readyToRecord}
          actionLabel={readyToRecord ? "End Run" : "Build Board"}
          onAction={completeBlockRun}
          stats={[
            ["Tile Score", `${tileScore}`],
            ["Best Tile", `${bestTile}`],
            ["Moves", `${moves}`],
            ["Merges", `${merges}`],
            ["Open Cells", `${emptyCells}`],
            ["Last Move", lastMove ? formatBlockDirection(lastMove) : "None"],
          ]}
        >
          <DifficultyMeter label="Board Strength" value={Math.min(100, (bestTile / 2048) * 100)} />
          <DangerMeter label="Board Pressure" value={Math.min(100, ((16 - emptyCells) / 16) * 100)} />
          <div className="rounded-md border border-white/10 bg-black/25 p-3 text-sm text-zinc-300">
            {boardFull ? "Board is full. Record the run when ready." : "Use buttons or arrow keys to combine matching blocks."}
          </div>
        </GameSidePanel>
      </div>
    </Card>
  );
}

function MoveButton({
  direction,
  disabled,
  onMove,
}: {
  direction: BlockDirection;
  disabled: boolean;
  onMove: (direction: BlockDirection) => void;
}) {
  const Icon = directionIcons[direction];

  return (
    <Button disabled={disabled} onClick={() => onMove(direction)} type="button" variant="secondary">
      <Icon className="size-4" />
      <span className="sr-only">{formatBlockDirection(direction)}</span>
    </Button>
  );
}

function createEmptyBlockBoard() {
  return Array.from({ length: 16 }, () => 0);
}

function addRandomBlock(board: number[]) {
  const empty = board.flatMap((tile, index) => (tile === 0 ? [index] : []));

  if (!empty.length) {
    return board;
  }

  const next = [...board];
  const index = empty[Math.floor(Math.random() * empty.length)];
  next[index] = Math.random() < 0.9 ? 2 : 4;

  return next;
}

function moveBlockBoard(board: number[], direction: BlockDirection): BlockMoveResult {
  const next = [...board];
  let scoreDelta = 0;
  let merges = 0;

  for (let lineIndex = 0; lineIndex < 4; lineIndex += 1) {
    const indexes = getBlockLineIndexes(lineIndex, direction);
    const line = indexes.map((index) => board[index]);
    const merged = mergeBlockLine(line);

    scoreDelta += merged.scoreDelta;
    merges += merged.merges;
    indexes.forEach((index, position) => {
      next[index] = merged.line[position];
    });
  }

  return {
    board: next,
    changed: next.some((tile, index) => tile !== board[index]),
    merges,
    scoreDelta,
  };
}

function getBlockLineIndexes(lineIndex: number, direction: BlockDirection) {
  if (direction === "left") {
    return [0, 1, 2, 3].map((column) => lineIndex * 4 + column);
  }

  if (direction === "right") {
    return [3, 2, 1, 0].map((column) => lineIndex * 4 + column);
  }

  if (direction === "up") {
    return [0, 1, 2, 3].map((row) => row * 4 + lineIndex);
  }

  return [3, 2, 1, 0].map((row) => row * 4 + lineIndex);
}

function mergeBlockLine(line: number[]) {
  const values = line.filter((tile) => tile > 0);
  const merged: number[] = [];
  let scoreDelta = 0;
  let merges = 0;

  for (let index = 0; index < values.length; index += 1) {
    if (values[index] === values[index + 1]) {
      const combined = values[index] * 2;
      merged.push(combined);
      scoreDelta += combined;
      merges += 1;
      index += 1;
    } else {
      merged.push(values[index]);
    }
  }

  while (merged.length < 4) {
    merged.push(0);
  }

  return { line: merged, merges, scoreDelta };
}

function canMoveBlockBoard(board: number[]) {
  return (["up", "down", "left", "right"] as const).some((direction) => moveBlockBoard(board, direction).changed);
}

function keyToBlockDirection(key: string): BlockDirection | null {
  if (key === "ArrowUp") {
    return "up";
  }

  if (key === "ArrowDown") {
    return "down";
  }

  if (key === "ArrowLeft") {
    return "left";
  }

  if (key === "ArrowRight") {
    return "right";
  }

  return null;
}

function formatBlockDirection(direction: BlockDirection) {
  return direction.charAt(0).toUpperCase() + direction.slice(1);
}

function getBestBooleanStreak(values: boolean[]) {
  let best = 0;
  let current = 0;

  values.forEach((value) => {
    current = value ? current + 1 : 0;
    best = Math.max(best, current);
  });

  return best;
}

function getCurrentBooleanStreak(values: boolean[]) {
  let streak = 0;

  for (let index = values.length - 1; index >= 0; index -= 1) {
    if (!values[index]) {
      break;
    }

    streak += 1;
  }

  return streak;
}

function GameSidePanel({
  actionDisabled,
  actionLabel,
  children,
  onAction,
  stats,
}: {
  actionDisabled: boolean;
  actionLabel: string;
  children?: ReactNode;
  onAction: () => void;
  stats: Array<[string, string]>;
}) {
  return (
    <div className="flex flex-col justify-between gap-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
      <div className="space-y-3">
        {stats.map(([label, value]) => (
          <div className="flex items-center justify-between gap-3 rounded-md bg-black/25 px-3 py-3" key={label}>
            <span className="text-sm text-zinc-400">{label}</span>
            <span className="font-black text-white">{value}</span>
          </div>
        ))}
        {children}
      </div>
      <Button disabled={actionDisabled} onClick={onAction} type="button">
        <Gauge className="size-4" />
        {actionLabel}
      </Button>
    </div>
  );
}
