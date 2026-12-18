import { RewardedAdType, type AdRewardConfig } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { getDailyLimitError } from "./reward-videos";

const config: AdRewardConfig = {
  adType: RewardedAdType.AD_60_SEC,
  cooldownMaxSeconds: 40,
  cooldownMinSeconds: 20,
  createdAt: new Date(0),
  dailyLimit: 40,
  durationSeconds: 60,
  enabled: false,
  id: "config-1",
  rewardEnergyShards: 2,
  rewardPoints: 8,
  updatedAt: new Date(0),
};

describe("reward video daily limits", () => {
  it("allows a reward when all daily caps have room", () => {
    expect(
      getDailyLimitError({
        completedByTypeToday: 0,
        completedToday: 0,
        config,
        dailyState: {
          adPointsEarned: 0,
          adsWatchedCount: 0,
          energyShardsEarned: 0,
        },
      }),
    ).toBeNull();
  });

  it("rejects when the daily completion cap is reached", () => {
    expect(
      getDailyLimitError({
        completedByTypeToday: 0,
        completedToday: 40,
        config,
        dailyState: {
          adPointsEarned: 0,
          adsWatchedCount: 40,
          energyShardsEarned: 0,
        },
      }),
    ).toBe("Daily reward video limit reached.");
  });

  it("rejects when the daily Points cap would be exceeded", () => {
    expect(
      getDailyLimitError({
        completedByTypeToday: 0,
        completedToday: 24,
        config,
        dailyState: {
          adPointsEarned: 197,
          adsWatchedCount: 24,
          energyShardsEarned: 0,
        },
      }),
    ).toBe("Daily reward video Points limit reached.");
  });

  it("rejects when the daily Energy Shard cap would be exceeded", () => {
    expect(
      getDailyLimitError({
        completedByTypeToday: 0,
        completedToday: 14,
        config,
        dailyState: {
          adPointsEarned: 0,
          adsWatchedCount: 14,
          energyShardsEarned: 29,
        },
      }),
    ).toBe("Daily Energy Shard reward limit reached.");
  });
});
