import { ChestType, type Prisma, type PrismaClient } from "@prisma/client";

import { economyDefaults } from "@/lib/economy";
import { prisma } from "@/lib/prisma";

type ConfigSource = Pick<PrismaClient, "economyConfig"> | Prisma.TransactionClient;

type RewardBundle = {
  coins?: number;
  energy?: number;
  energyShards?: number;
  points?: number;
  xp?: number;
};

type GameRewardBand = {
  coinReward: number;
  minScore: number;
  tier: "low" | "medium" | "high";
  xpReward: number;
};

type ConfigKind = "boolean" | "json" | "number";

const positiveNumberConfigKeys = new Set<string>([
  "dailyEnergy",
  "energyShardsPerEnergy",
  "maxUsableEnergyPerDay",
  "dailyCampaignEntryCost",
  "weeklyCampaignEntryCost",
  "monthlyCampaignEntryCost",
]);

export type EconomySettings = {
  ad15SecondRewardPoints: number;
  ad30SecondRewardEnergyShards: number;
  ad30SecondRewardPoints: number;
  ad60SecondRewardEnergyShards: number;
  ad60SecondRewardPoints: number;
  adCooldownMaxSeconds: number;
  adCooldownMinSeconds: number;
  chestRewards: Record<ChestType, RewardBundle[]>;
  dailyCampaignEntryCost: number;
  dailyEnergy: number;
  dailyMissionPointCap: number;
  energyStoreEnabled: boolean;
  energyStoreMockPurchasesEnabled: boolean;
  energyShardsPerEnergy: number;
  gameRewardRanges: Record<string, GameRewardBand[]>;
  maxAdEnergyShardsPerDay: number;
  maxAdPointsPerDay: number;
  maxExtraEnergyPerDay: number;
  maxRewardedAdsPerDay: number;
  maxUsableEnergyPerDay: number;
  monthlyCampaignEntryCost: number;
  referralRewardPoints: number;
  signupBonusPoints: number;
  streakRewards: Record<string, RewardBundle>;
  weeklyCampaignEntryCost: number;
  weeklyMissionPointCap: number;
};

export const defaultChestRewards: EconomySettings["chestRewards"] = {
  [ChestType.DAILY]: [
    { coins: 25 },
    { points: 3 },
    { xp: 30 },
    { energyShards: 1 },
  ],
  [ChestType.MISSION]: [
    { points: 10 },
    { points: 15 },
    { points: 25 },
    { coins: 75 },
    { energy: 1 },
    { xp: 80 },
  ],
  [ChestType.WEEKLY]: [
    { points: 50 },
    { points: 75 },
    { points: 100 },
  ],
};

export const defaultStreakRewards: EconomySettings["streakRewards"] = {
  "1": { points: 2 },
  "2": { points: 3 },
  "3": { points: 4 },
  "4": { points: 5 },
  "5": { points: 6 },
  "6": { points: 8 },
  "7": { energy: 1, points: 10 },
};

export const defaultGameRewardRanges: EconomySettings["gameRewardRanges"] = {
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
};

export const economyConfigDefinitions = {
  ad15SecondRewardPoints: ["number", economyDefaults.ad15SecondRewardPoints, "Points granted for a 15-second reward video placeholder"],
  ad30SecondRewardEnergyShards: ["number", economyDefaults.ad30SecondRewardEnergyShards, "Energy Shards granted for a 30-second reward video placeholder"],
  ad30SecondRewardPoints: ["number", economyDefaults.ad30SecondRewardPoints, "Points granted for a 30-second reward video placeholder"],
  ad60SecondRewardEnergyShards: ["number", economyDefaults.ad60SecondRewardEnergyShards, "Energy Shards granted for a 60-second reward video placeholder"],
  ad60SecondRewardPoints: ["number", economyDefaults.ad60SecondRewardPoints, "Points granted for a 60-second reward video placeholder"],
  adCooldownMaxSeconds: ["number", economyDefaults.adCooldownMaxSeconds, "Maximum reward video cooldown in seconds"],
  adCooldownMinSeconds: ["number", economyDefaults.adCooldownMinSeconds, "Minimum reward video cooldown in seconds"],
  chestRewards: ["json", defaultChestRewards, "Configurable chest reward bundles"],
  dailyCampaignEntryCost: ["number", economyDefaults.dailyCampaignEntryCost, "Points required for one Daily Campaign entry"],
  dailyEnergy: ["number", economyDefaults.dailyEnergy, "Daily free Energy claim amount"],
  dailyMissionPointCap: ["number", economyDefaults.dailyMissionPointCap, "Maximum Points from daily mission claims per user per day"],
  energyStoreEnabled: ["boolean", false, "Enable the Energy Shard Store surface"],
  energyStoreMockPurchasesEnabled: ["boolean", false, "Enable development-only mock Energy Shard purchases"],
  energyShardsPerEnergy: ["number", economyDefaults.energyShardsPerEnergy, "Energy Shards required for one extra Energy"],
  gameRewardRanges: ["json", defaultGameRewardRanges, "Game score reward ranges"],
  maxAdEnergyShardsPerDay: ["number", economyDefaults.maxAdEnergyShardsPerDay, "Maximum Energy Shards from reward videos per user per day"],
  maxAdPointsPerDay: ["number", economyDefaults.maxAdPointsPerDay, "Maximum Points from reward videos per user per day"],
  maxExtraEnergyPerDay: ["number", economyDefaults.maxExtraEnergyPerDay, "Maximum extra Energy a user can earn per day"],
  maxRewardedAdsPerDay: ["number", economyDefaults.maxRewardedAdsPerDay, "Maximum rewarded video completions per user per day"],
  maxUsableEnergyPerDay: ["number", economyDefaults.maxUsableEnergyPerDay, "Maximum total usable Energy per day"],
  monthlyCampaignEntryCost: ["number", economyDefaults.monthlyCampaignEntryCost, "Points required for one Monthly Campaign entry"],
  referralRewardPoints: ["number", economyDefaults.referralRewardPoints, "Points granted for a verified friend invite"],
  signupBonusPoints: ["number", economyDefaults.signupBonusPoints, "Points granted after signup"],
  streakRewards: ["json", defaultStreakRewards, "Configurable streak rewards by day"],
  weeklyCampaignEntryCost: ["number", economyDefaults.weeklyCampaignEntryCost, "Points required for one Weekly Campaign entry"],
  weeklyMissionPointCap: ["number", economyDefaults.weeklyMissionPointCap, "Maximum Points from weekly mission claims per user per week"],
} as const;

export type EconomyConfigKey = keyof typeof economyConfigDefinitions;

export async function getEconomySettings(source: ConfigSource = prisma): Promise<EconomySettings> {
  const entries = await readConfigEntries(source);
  const byKey = new Map(entries.map((entry) => [entry.key, entry.value]));

  return Object.fromEntries(
    Object.entries(economyConfigDefinitions).map(([key, definition]) => {
      const [kind, fallback] = definition;
      const stored = byKey.get(key);

      return [key, normalizeConfigValue(kind, stored ?? fallback, fallback)];
    }),
  ) as EconomySettings;
}

export async function getEconomyNumber(source: ConfigSource, key: EconomyConfigKey) {
  const definition = economyConfigDefinitions[key];

  if (definition[0] !== "number") {
    throw new Error("Economy config key is not numeric.");
  }

  const settings = await getEconomySettings(source);

  return settings[key] as number;
}

export async function saveEconomyConfig(
  source: Prisma.TransactionClient,
  input: {
    adminUserId: string;
    key: string;
    rawValue: string;
  },
) {
  if (!isEconomyConfigKey(input.key)) {
    throw new Error("Economy config key is not supported.");
  }

  const [kind, fallback, description] = economyConfigDefinitions[input.key];
  const value = parseConfigInput(kind, input.rawValue, fallback);
  validateConfigValue(input.key, value);

  return source.economyConfig.upsert({
    create: {
      description,
      key: input.key,
      updatedByAdminId: input.adminUserId,
      value: value as Prisma.InputJsonValue,
    },
    update: {
      description,
      updatedByAdminId: input.adminUserId,
      value: value as Prisma.InputJsonValue,
    },
    where: { key: input.key },
  });
}

export function getCampaignEntryDefaults(settings: EconomySettings) {
  return {
    DAILY: settings.dailyCampaignEntryCost,
    MONTHLY: settings.monthlyCampaignEntryCost,
    WEEKLY: settings.weeklyCampaignEntryCost,
  };
}

export function pickGameReward(
  settings: EconomySettings,
  gameSlug: string,
  score: number,
) {
  const ranges = settings.gameRewardRanges[gameSlug] ?? defaultGameRewardRanges[gameSlug];
  const sorted = [...ranges].sort((a, b) => a.minScore - b.minScore);
  const band = sorted.reduce((selected, current) => (score >= current.minScore ? current : selected), sorted[0]);

  return {
    coins: band.coinReward,
    tier: band.tier,
    xp: band.xpReward,
  };
}

export function isEconomyConfigKey(key: string): key is EconomyConfigKey {
  return key in economyConfigDefinitions;
}

async function readConfigEntries(source: ConfigSource) {
  if (!("economyConfig" in source)) {
    return [];
  }

  try {
    return await source.economyConfig.findMany();
  } catch {
    return [];
  }
}

function normalizeConfigValue(kind: ConfigKind, value: unknown, fallback: unknown) {
  if (kind === "number") {
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
  }

  if (kind === "boolean") {
    return typeof value === "boolean" ? value : fallback;
  }

  return value ?? fallback;
}

function parseConfigInput(kind: ConfigKind, rawValue: string, fallback: unknown) {
  if (kind === "number") {
    const value = Number(rawValue);

    if (!Number.isInteger(value) || value < 0) {
      throw new Error("Economy config value must be a non-negative whole number.");
    }

    return value;
  }

  if (kind === "boolean") {
    return ["1", "true", "on", "yes"].includes(rawValue.toLowerCase());
  }

  try {
    const parsed = JSON.parse(rawValue);

    if (!parsed || typeof parsed !== "object") {
      throw new Error("Expected JSON object.");
    }

    return parsed;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Economy config JSON is invalid: ${error.message}`);
    }

    return fallback;
  }
}

function validateConfigValue(key: string, value: unknown) {
  if (
    positiveNumberConfigKeys.has(key) &&
    (typeof value !== "number" || !Number.isInteger(value) || value <= 0)
  ) {
    throw new Error("Economy config value must be a positive whole number.");
  }

  if (
    key === "maxExtraEnergyPerDay" &&
    (typeof value !== "number" || !Number.isInteger(value) || value < 0)
  ) {
    throw new Error("Max extra Energy must be a non-negative whole number.");
  }

  if (key === "gameRewardRanges") {
    validateGameRewardRanges(value);
  }

  if (key === "chestRewards" || key === "streakRewards") {
    validateRewardBundles(value);
  }
}

function validateGameRewardRanges(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Game reward ranges must be a JSON object keyed by game slug.");
  }

  for (const [gameSlug, ranges] of Object.entries(value)) {
    if (!Array.isArray(ranges) || ranges.length === 0) {
      throw new Error(`Reward ranges for ${gameSlug} must be a non-empty array.`);
    }

    for (const range of ranges) {
      if (!range || typeof range !== "object" || Array.isArray(range)) {
        throw new Error(`Reward range for ${gameSlug} must be an object.`);
      }

      const candidate = range as Partial<GameRewardBand> & Record<string, unknown>;
      const { coinReward, minScore, tier, xpReward } = candidate;

      if ("points" in candidate || "pointReward" in candidate || "energyShards" in candidate || "campaignEntries" in candidate) {
        throw new Error("Game reward ranges may only configure Coins and XP rewards.");
      }

      if (
        typeof minScore !== "number" ||
        typeof coinReward !== "number" ||
        typeof xpReward !== "number" ||
        !Number.isInteger(minScore) ||
        !Number.isInteger(coinReward) ||
        !Number.isInteger(xpReward) ||
        minScore < 0 ||
        coinReward < 0 ||
        xpReward < 0 ||
        (tier !== "low" && tier !== "medium" && tier !== "high")
      ) {
        throw new Error(`Reward range for ${gameSlug} must include minScore, coinReward, xpReward, and tier.`);
      }
    }
  }
}

function validateRewardBundles(value: unknown) {
  const bundles = Array.isArray(value)
    ? value
    : value && typeof value === "object"
      ? Object.values(value).flat()
      : [];

  if (!bundles.length) {
    throw new Error("Reward bundles must include at least one reward option.");
  }

  for (const bundle of bundles) {
    if (!bundle || typeof bundle !== "object" || Array.isArray(bundle)) {
      throw new Error("Reward bundle entries must be objects.");
    }

    for (const [field, fieldValue] of Object.entries(bundle)) {
      if (field === "cosmetic") {
        if (typeof fieldValue !== "string" || !fieldValue.trim()) {
          throw new Error("Cosmetic reward labels must be text.");
        }

        continue;
      }

      if (!["coins", "energy", "energyShards", "points", "xp"].includes(field)) {
        throw new Error(`Reward bundle field ${field} is not supported.`);
      }

      if (typeof fieldValue !== "number" || !Number.isInteger(fieldValue) || fieldValue < 0) {
        throw new Error("Reward bundle amounts must be non-negative whole numbers.");
      }
    }
  }
}
