import {
  CurrencyType,
  GameStatus,
  LedgerDirection,
  LedgerStatus,
  MissionStatus,
  MissionType,
  PrismaClient,
  RewardedAdType,
  TaskStatus,
  TaskVerificationType,
  UserRole,
} from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const databaseUrl = getDatabaseUrl();
const pool = new Pool({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const economyConfig = [
  ["dailyEnergy", 10, "Daily free Energy claim amount"],
  ["maxExtraEnergyPerDay", 10, "Maximum extra Energy a user can earn per day"],
  ["maxUsableEnergyPerDay", 20, "Maximum total usable Energy per day"],
  ["signupBonusPoints", 10, "Points granted after signup"],
  ["referralRewardPoints", 5, "Points granted for a verified friend invite"],
  ["ad15SecondRewardPoints", 2, "Points granted for a 15-second reward video placeholder"],
  ["ad30SecondRewardPoints", 4, "Points granted for a 30-second reward video placeholder"],
  ["ad30SecondRewardEnergyShards", 1, "Energy Shards granted for a 30-second reward video placeholder"],
  ["ad60SecondRewardPoints", 8, "Points granted for a 60-second reward video placeholder"],
  ["ad60SecondRewardEnergyShards", 2, "Energy Shards granted for a 60-second reward video placeholder"],
  ["adCooldownMinSeconds", 20, "Minimum reward video cooldown in seconds"],
  ["adCooldownMaxSeconds", 40, "Maximum reward video cooldown in seconds"],
  ["maxRewardedAdsPerDay", 40, "Maximum rewarded video completions per user per day"],
  ["maxAdPointsPerDay", 200, "Maximum Points from reward videos per user per day"],
  ["maxAdEnergyShardsPerDay", 30, "Maximum Energy Shards from reward videos per user per day"],
  ["energyShardsPerEnergy", 3, "Energy Shards required for one extra Energy"],
  ["energyStoreEnabled", false, "Enable the Energy Shard Store surface"],
  ["energyStoreMockPurchasesEnabled", false, "Enable development-only mock Energy Shard purchases"],
  ["dailyCampaignEntryCost", 100, "Points required for one Daily Campaign entry"],
  ["weeklyCampaignEntryCost", 750, "Points required for one Weekly Campaign entry"],
  ["monthlyCampaignEntryCost", 3000, "Points required for one Monthly Campaign entry"],
  ["dailyMissionPointCap", 50, "Maximum Points from daily mission claims per user per day"],
  ["weeklyMissionPointCap", 400, "Maximum Points from weekly mission claims per user per week"],
  [
    "chestRewards",
    {
      DAILY: [{ coins: 25 }, { points: 3 }, { xp: 30 }, { energyShards: 1 }],
      MISSION: [{ points: 10 }, { points: 15 }, { points: 25 }, { coins: 75 }, { energy: 1 }, { xp: 80 }],
      WEEKLY: [{ points: 50 }, { points: 75 }, { points: 100 }],
    },
    "Configurable chest reward bundles",
  ],
  [
    "streakRewards",
    {
      "1": { points: 2 },
      "2": { points: 3 },
      "3": { points: 4 },
      "4": { points: 5 },
      "5": { points: 6 },
      "6": { points: 8 },
      "7": { energy: 1, points: 10 },
    },
    "Configurable streak rewards by day",
  ],
  [
    "gameRewardRanges",
    {
      "diamond-grid": [
        { coinReward: 0, minScore: 0, tier: "low", xpReward: 5 },
        { coinReward: 30, minScore: 500, tier: "medium", xpReward: 15 },
        { coinReward: 80, minScore: 900, tier: "high", xpReward: 30 },
      ],
      "reaction-rush": [
        { coinReward: 0, minScore: 0, tier: "low", xpReward: 5 },
        { coinReward: 20, minScore: 700, tier: "medium", xpReward: 10 },
        { coinReward: 60, minScore: 1300, tier: "high", xpReward: 25 },
      ],
      "rocket-climb": [
        { coinReward: 0, minScore: 0, tier: "low", xpReward: 5 },
        { coinReward: 25, minScore: 700, tier: "medium", xpReward: 10 },
        { coinReward: 70, minScore: 1300, tier: "high", xpReward: 25 },
      ],
      "quiz-battle": [
        { coinReward: 0, minScore: 0, tier: "low", xpReward: 5 },
        { coinReward: 25, minScore: 950, tier: "medium", xpReward: 12 },
        { coinReward: 65, minScore: 1850, tier: "high", xpReward: 25 },
      ],
      "block-puzzle-2048": [
        { coinReward: 0, minScore: 0, tier: "low", xpReward: 5 },
        { coinReward: 30, minScore: 1500, tier: "medium", xpReward: 15 },
        { coinReward: 75, minScore: 3400, tier: "high", xpReward: 30 },
      ],
    },
    "Game score reward ranges",
  ],
] as const;

const defaultGames = [
  {
    slug: "diamond-grid",
    title: "Diamond Grid Puzzle",
    description: "Choose a grid, tune the hazard count, reveal diamonds, and end the run before elimination.",
    energyCost: 1,
    minLevel: 1,
    status: GameStatus.ACTIVE,
  },
  {
    slug: "rocket-climb",
    title: "Rocket Climb",
    description: "Guide an auto-climbing rocket and end the run with clean timing.",
    energyCost: 1,
    minLevel: 1,
    status: GameStatus.ACTIVE,
  },
  {
    slug: "reaction-rush",
    title: "Reaction Rush",
    description: "React to visual prompts, keep accuracy high, and build a streak.",
    energyCost: 1,
    minLevel: 1,
    status: GameStatus.ACTIVE,
  },
  {
    slug: "quiz-battle",
    title: "Quiz Battle",
    description: "Answer rapid-fire arena questions. Correct answers, speed, and streaks raise the score.",
    energyCost: 1,
    minLevel: 1,
    status: GameStatus.ACTIVE,
  },
  {
    slug: "block-puzzle-2048",
    title: "Block Puzzle 2048",
    description: "Slide numbered blocks, combine matches, and end the run with the strongest board you can build.",
    energyCost: 1,
    minLevel: 1,
    status: GameStatus.ACTIVE,
  },
  {
    slug: "chess",
    title: "Chess",
    description: "Future strategy challenge placeholder for head-to-head skill play.",
    energyCost: 1,
    minLevel: 3,
    status: GameStatus.DISABLED,
  },
  {
    slug: "takhte-nard",
    title: "Takhte Nard",
    description: "Future board challenge placeholder for premium skill play.",
    energyCost: 1,
    minLevel: 3,
    status: GameStatus.DISABLED,
  },
  {
    slug: "hokm",
    title: "Hokm",
    description: "Future card challenge placeholder for team-based skill play.",
    energyCost: 1,
    minLevel: 3,
    status: GameStatus.DISABLED,
  },
  {
    slug: "dama",
    title: "Dama",
    description: "Future board challenge placeholder for tactical skill play.",
    energyCost: 1,
    minLevel: 3,
    status: GameStatus.DISABLED,
  },
];

const now = new Date();
const day = 24 * 60 * 60 * 1000;

const defaultCampaigns = [
  {
    title: "Daily Boost Campaign",
    description: "Enter with Points for a daily virtual reward spotlight.",
    type: "DAILY" as const,
    entryCostPoints: 100,
    maxEntriesPerUser: 3,
    prizeTitle: "Daily Champion Badge",
    prizeDescription: "Daily badge and 24-hour profile styling.",
    prizeType: "VIRTUAL" as const,
    startsAt: now,
    endsAt: new Date(now.getTime() + day),
    status: "ACTIVE" as const,
  },
  {
    title: "Weekly Arena Campaign",
    description: "Enter with Points for weekly virtual reward entries.",
    type: "WEEKLY" as const,
    entryCostPoints: 750,
    maxEntriesPerUser: 5,
    prizeTitle: "Seven-Day XP Boost",
    prizeDescription: "Seven-day progression boost and profile frame for active players.",
    prizeType: "VIRTUAL" as const,
    startsAt: now,
    endsAt: new Date(now.getTime() + 7 * day),
    status: "ACTIVE" as const,
  },
  {
    title: "Monthly Season Campaign",
    description: "Season-long entries for an admin-controlled virtual prize.",
    type: "MONTHLY" as const,
    entryCostPoints: 3000,
    maxEntriesPerUser: 10,
    prizeTitle: "Season Cosmetic Bundle",
    prizeDescription: "Title, badge, and profile styling set controlled by admin.",
    prizeType: "VIRTUAL" as const,
    startsAt: now,
    endsAt: new Date(now.getTime() + 30 * day),
    status: "DRAFT" as const,
  },
];

const defaultAdRewardConfigs = [
  {
    adType: RewardedAdType.AD_15_SEC,
    cooldownMaxSeconds: 40,
    cooldownMinSeconds: 20,
    dailyLimit: 40,
    durationSeconds: 15,
    enabled: false,
    rewardEnergyShards: 0,
    rewardPoints: 2,
  },
  {
    adType: RewardedAdType.AD_30_SEC,
    cooldownMaxSeconds: 40,
    cooldownMinSeconds: 20,
    dailyLimit: 40,
    durationSeconds: 30,
    enabled: false,
    rewardEnergyShards: 1,
    rewardPoints: 4,
  },
  {
    adType: RewardedAdType.AD_60_SEC,
    cooldownMaxSeconds: 40,
    cooldownMinSeconds: 20,
    dailyLimit: 40,
    durationSeconds: 60,
    enabled: false,
    rewardEnergyShards: 2,
    rewardPoints: 8,
  },
];

const defaultEnergyPacks = [
  {
    id: "energy-pack-small",
    title: "Small Pack",
    shardAmount: 3,
    description: "Equals 1 Energy",
    pricePlaceholder: "Price later",
    enabled: false,
  },
  {
    id: "energy-pack-medium",
    title: "Medium Pack",
    shardAmount: 9,
    description: "Equals 3 Energy",
    pricePlaceholder: "Price later",
    enabled: false,
  },
  {
    id: "energy-pack-large",
    title: "Large Pack",
    shardAmount: 30,
    description: "Equals 10 Energy",
    pricePlaceholder: "Price later",
    enabled: false,
  },
];

const defaultTasks = [
  {
    title: "Profile setup mission",
    description: "Placeholder for profile completion rewards when verification rules are ready.",
    rewardCoins: 0,
    rewardEnergyShards: 0,
    rewardPoints: 5,
    status: TaskStatus.ACTIVE,
    verificationType: TaskVerificationType.MANUAL,
  },
  {
    title: "Community check-in",
    description: "Placeholder for future community task verification.",
    rewardCoins: 25,
    rewardEnergyShards: 1,
    rewardPoints: 0,
    status: TaskStatus.ACTIVE,
    verificationType: TaskVerificationType.AUTO_LATER,
  },
];

const defaultMissions = [
  {
    description: "Start three game sessions.",
    rewardPoints: 5,
    slug: "daily-play-3-games",
    targetValue: 3,
    title: "Play 3 games",
    triggerType: "PLAY_GAME",
    type: MissionType.DAILY,
  },
  {
    description: "Start seven game sessions.",
    rewardPoints: 10,
    slug: "daily-play-7-games",
    targetValue: 7,
    title: "Play 7 games",
    triggerType: "PLAY_GAME",
    type: MissionType.DAILY,
  },
  {
    description: "Find ten diamonds across Diamond Grid runs.",
    rewardPoints: 8,
    slug: "daily-diamond-grid-10-diamonds",
    targetValue: 10,
    title: "Find 10 diamonds in Diamond Grid",
    triggerType: "DIAMOND_GRID_DIAMONDS_FOUND",
    type: MissionType.DAILY,
  },
  {
    description: "Use End Run to secure a Diamond Grid reward once.",
    rewardPoints: 5,
    slug: "daily-diamond-grid-secure-once",
    targetValue: 1,
    title: "Secure Reward once in Diamond Grid",
    triggerType: "DIAMOND_GRID_SECURE_REWARD",
    type: MissionType.DAILY,
  },
  {
    description: "Reach 500 altitude in Rocket Climb.",
    rewardPoints: 5,
    slug: "daily-rocket-climb-altitude-500",
    targetValue: 1,
    title: "Reach 500 altitude in Rocket Climb",
    triggerType: "ROCKET_CLIMB_ALTITUDE_500",
    type: MissionType.DAILY,
  },
  {
    description: "Start Reaction Rush three times.",
    rewardPoints: 5,
    slug: "daily-reaction-rush-3-plays",
    targetValue: 3,
    title: "Play Reaction Rush 3 times",
    triggerType: "REACTION_RUSH_PLAY",
    type: MissionType.DAILY,
  },
  {
    description: "Finish Reaction Rush with at least 80% accuracy.",
    rewardPoints: 5,
    slug: "daily-reaction-rush-accuracy-80",
    targetValue: 1,
    title: "Score 80%+ accuracy in Reaction Rush",
    triggerType: "REACTION_RUSH_ACCURACY_80",
    type: MissionType.DAILY,
  },
  {
    description: "Answer ten quiz questions across Quiz Battle runs.",
    rewardPoints: 5,
    slug: "daily-answer-10-quiz-questions",
    targetValue: 10,
    title: "Answer 10 quiz questions",
    triggerType: "QUIZ_QUESTIONS_ANSWERED",
    type: MissionType.DAILY,
  },
  {
    description: "Play one puzzle game today.",
    rewardPoints: 3,
    slug: "daily-play-one-puzzle-game",
    targetValue: 1,
    title: "Play one puzzle game",
    triggerType: "PUZZLE_GAME_PLAY",
    type: MissionType.DAILY,
  },
  {
    description: "Start thirty game sessions this week.",
    rewardPoints: 50,
    slug: "weekly-play-30-games",
    targetValue: 30,
    title: "Play 30 games",
    triggerType: "PLAY_GAME",
    type: MissionType.WEEKLY,
  },
  {
    description: "Complete twenty daily missions this week.",
    rewardPoints: 100,
    slug: "weekly-complete-20-daily-missions",
    targetValue: 20,
    title: "Complete 20 daily missions",
    triggerType: "COMPLETE_DAILY_MISSION",
    type: MissionType.WEEKLY,
  },
  {
    description: "Reach Level 5 through XP progression.",
    rewardPoints: 75,
    slug: "weekly-reach-level-5",
    targetValue: 5,
    title: "Reach Level 5",
    triggerType: "REACH_LEVEL",
    type: MissionType.WEEKLY,
  },
  {
    description: "Reach 500 altitude in Rocket Climb ten times this week.",
    rewardPoints: 50,
    slug: "weekly-rocket-climb-high-altitude-10",
    targetValue: 10,
    title: "Reach high altitude in Rocket Climb 10 times",
    triggerType: "ROCKET_CLIMB_ALTITUDE_500",
    type: MissionType.WEEKLY,
  },
  {
    description: "Secure Diamond Grid rewards ten times this week.",
    rewardPoints: 50,
    slug: "weekly-secure-diamond-grid-10",
    targetValue: 10,
    title: "Secure Diamond Grid reward 10 times",
    triggerType: "DIAMOND_GRID_SECURE_REWARD",
    type: MissionType.WEEKLY,
  },
  {
    description: "Invite three friends who verify and play three games.",
    rewardPoints: 15,
    slug: "weekly-invite-3-active-friends",
    targetValue: 3,
    title: "Invite 3 verified active friends",
    triggerType: "ACTIVE_REFERRAL",
    type: MissionType.WEEKLY,
  },
];

const obsoleteMissionSlugs = [
  "daily-login-today",
  "daily-complete-2-games",
  "daily-rocket-climb-500",
  "daily-diamond-grid-3-solves",
  "weekly-enter-daily-campaign-3-times",
];

async function main() {
  for (const [key, value, description] of economyConfig) {
    await prisma.economyConfig.upsert({
      where: { key },
      create: { key, value, description },
      update: { value, description },
    });
  }

  for (const game of defaultGames) {
    await prisma.game.upsert({
      where: { slug: game.slug },
      create: game,
      update: game,
    });
  }

  for (const campaign of defaultCampaigns) {
    const existing = await prisma.campaign.findFirst({
      where: { title: campaign.title, type: campaign.type },
    });

    if (existing) {
      await prisma.campaign.update({
        where: { id: existing.id },
        data: campaign,
      });
    } else {
      await prisma.campaign.create({ data: campaign });
    }
  }

  for (const config of defaultAdRewardConfigs) {
    await prisma.adRewardConfig.upsert({
      where: { adType: config.adType },
      create: config,
      update: config,
    });
  }

  for (const pack of defaultEnergyPacks) {
    await prisma.energyPack.upsert({
      where: { id: pack.id },
      create: pack,
      update: pack,
    });
  }

  for (const task of defaultTasks) {
    const existing = await prisma.task.findFirst({
      where: { title: task.title },
    });

    if (existing) {
      await prisma.task.update({
        data: task,
        where: { id: existing.id },
      });
    } else {
      await prisma.task.create({ data: task });
    }
  }

  for (const mission of defaultMissions) {
    await prisma.mission.upsert({
      create: {
        ...mission,
        status: MissionStatus.ACTIVE,
      },
      update: {
        ...mission,
        status: MissionStatus.ACTIVE,
      },
      where: { slug: mission.slug },
    });
  }

  await prisma.mission.updateMany({
    data: { status: MissionStatus.ARCHIVED },
    where: { slug: { in: obsoleteMissionSlugs } },
  });

  if (process.env.NODE_ENV !== "production" && process.env.SEED_DEV_USER !== "false") {
    await seedDevelopmentUser();
  }
}

async function seedDevelopmentUser() {
  await prisma.$transaction(async (tx) => {
    const now = new Date();
    const user = await tx.user.upsert({
      create: {
        displayName: "Development Player",
        phone: "+09123456789",
        profileCompletedAt: now,
        referralCode: "DEVPLAYER",
        role: UserRole.ADMIN,
        username: "dev_player",
      },
      update: {
        displayName: "Development Player",
        profileCompletedAt: now,
        role: UserRole.ADMIN,
      },
      where: { phone: "+09123456789" },
    });

    const wallet = await tx.wallet.upsert({
      create: { userId: user.id },
      update: {},
      where: { userId: user.id },
    });

    if (user.signupBonusClaimedAt) {
      return;
    }

    const signupBonusPoints = Number(economyConfig.find(([key]) => key === "signupBonusPoints")?.[1] ?? 10);
    const balanceAfter = wallet.pointBalance + signupBonusPoints;

    await tx.wallet.update({
      data: { pointBalance: balanceAfter },
      where: { userId: user.id },
    });

    await tx.ledgerEntry.create({
      data: {
        amount: signupBonusPoints,
        balanceAfter,
        currencyType: CurrencyType.POINT,
        direction: LedgerDirection.CREDIT,
        idempotencyKey: [
          user.id,
          CurrencyType.POINT,
          LedgerDirection.CREDIT,
          "SIGNUP_BONUS",
          "AUTH_ONBOARDING",
          user.id,
        ].join(":"),
        reason: "SIGNUP_BONUS",
        sourceId: user.id,
        sourceType: "AUTH_ONBOARDING",
        status: LedgerStatus.APPROVED,
        userId: user.id,
      },
    });

    await tx.user.update({
      data: { signupBonusClaimedAt: now },
      where: { id: user.id },
    });
  });

  console.info("[seed] Development login: 09123456789 with OTP 123456");
}

main()
  .then(async () => {
    await prisma.$disconnect();
    await pool.end();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    await pool.end();
    process.exit(1);
  });

function getDatabaseUrl() {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL is required in production.");
  }

  return "postgresql://postgres:postgres@localhost:5432/free_money_web?schema=public";
}
