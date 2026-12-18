import { describe, expect, it } from "vitest";

import { economyDefaults } from "./economy";

describe("economy defaults", () => {
  it("keeps Phase 1 campaign entry costs aligned with product rules", () => {
    expect(economyDefaults.dailyCampaignEntryCost).toBe(100);
    expect(economyDefaults.weeklyCampaignEntryCost).toBe(750);
    expect(economyDefaults.monthlyCampaignEntryCost).toBe(3000);
  });

  it("keeps Energy caps separated from Points and Coins", () => {
    expect(economyDefaults.dailyEnergy).toBe(10);
    expect(economyDefaults.maxExtraEnergyPerDay).toBe(10);
    expect(economyDefaults.maxUsableEnergyPerDay).toBe(20);
    expect(economyDefaults.energyShardsPerEnergy).toBe(3);
  });

  it("keeps rewarded video placeholder values aligned with Phase 2.5 rules", () => {
    expect(economyDefaults.ad15SecondRewardPoints).toBe(2);
    expect(economyDefaults.ad30SecondRewardPoints).toBe(4);
    expect(economyDefaults.ad30SecondRewardEnergyShards).toBe(1);
    expect(economyDefaults.ad60SecondRewardPoints).toBe(8);
    expect(economyDefaults.ad60SecondRewardEnergyShards).toBe(2);
    expect(economyDefaults.adCooldownMinSeconds).toBe(20);
    expect(economyDefaults.adCooldownMaxSeconds).toBe(40);
    expect(economyDefaults.maxRewardedAdsPerDay).toBe(40);
    expect(economyDefaults.maxAdPointsPerDay).toBe(200);
    expect(economyDefaults.maxAdEnergyShardsPerDay).toBe(30);
  });

  it("keeps mission and referral Point caps aligned with Phase 4 rules", () => {
    expect(economyDefaults.dailyMissionPointCap).toBe(50);
    expect(economyDefaults.weeklyMissionPointCap).toBe(400);
    expect(economyDefaults.referralRewardPoints).toBe(5);
  });
});
