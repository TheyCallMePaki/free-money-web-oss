export const economyDefaults = {
  dailyEnergy: 10,
  maxExtraEnergyPerDay: 10,
  maxUsableEnergyPerDay: 20,
  signupBonusPoints: 10,
  referralRewardPoints: 5,
  ad15SecondRewardPoints: 2,
  ad30SecondRewardPoints: 4,
  ad30SecondRewardEnergyShards: 1,
  ad60SecondRewardPoints: 8,
  ad60SecondRewardEnergyShards: 2,
  adCooldownMinSeconds: 20,
  adCooldownMaxSeconds: 40,
  maxRewardedAdsPerDay: 40,
  maxAdPointsPerDay: 200,
  maxAdEnergyShardsPerDay: 30,
  energyShardsPerEnergy: 3,
  dailyCampaignEntryCost: 100,
  weeklyCampaignEntryCost: 750,
  monthlyCampaignEntryCost: 3000,
  dailyMissionPointCap: 50,
  weeklyMissionPointCap: 400,
} as const;

export type CurrencyKind = "energy" | "coins" | "points" | "xp" | "energyShards";

export const currencyLabels: Record<CurrencyKind, string> = {
  energy: "Energy",
  coins: "Coins",
  points: "Points",
  xp: "XP",
  energyShards: "Energy Shards",
};
