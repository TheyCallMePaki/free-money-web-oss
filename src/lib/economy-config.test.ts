import { describe, expect, it, vi } from "vitest";

import { saveEconomyConfig } from "./economy-config";

function createConfigTx() {
  const upsert = vi.fn(async ({ create, update }: { create: unknown; update: unknown }) => update ?? create);

  return {
    economyConfig: {
      upsert,
    },
    upsert,
  };
}

describe("economy config controls", () => {
  it("allows admins to save game reward ranges with Coins and XP only", async () => {
    const fake = createConfigTx();

    await saveEconomyConfig(fake as never, {
      adminUserId: "admin-1",
      key: "gameRewardRanges",
      rawValue: JSON.stringify({
        "diamond-grid": [
          { coinReward: 0, minScore: 0, tier: "low", xpReward: 5 },
          { coinReward: 50, minScore: 700, tier: "medium", xpReward: 20 },
        ],
      }),
    });

    expect(fake.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          key: "gameRewardRanges",
          updatedByAdminId: "admin-1",
        }),
      }),
    );
  });

  it("rejects game reward ranges that try to grant Points", async () => {
    const fake = createConfigTx();

    await expect(
      saveEconomyConfig(fake as never, {
        adminUserId: "admin-1",
        key: "gameRewardRanges",
        rawValue: JSON.stringify({
          "diamond-grid": [
            { coinReward: 0, minScore: 0, points: 10, tier: "low", xpReward: 5 },
          ],
        }),
      }),
    ).rejects.toThrow("Game reward ranges may only configure Coins and XP rewards.");

    expect(fake.upsert).not.toHaveBeenCalled();
  });

  it("rejects zero-value core Energy controls", async () => {
    const fake = createConfigTx();

    await expect(
      saveEconomyConfig(fake as never, {
        adminUserId: "admin-1",
        key: "energyShardsPerEnergy",
        rawValue: "0",
      }),
    ).rejects.toThrow("Economy config value must be a positive whole number.");

    expect(fake.upsert).not.toHaveBeenCalled();
  });

  it("rejects unsupported chest reward fields", async () => {
    const fake = createConfigTx();

    await expect(
      saveEconomyConfig(fake as never, {
        adminUserId: "admin-1",
        key: "chestRewards",
        rawValue: JSON.stringify({
          DAILY: [{ rewardBoxes: 1 }],
        }),
      }),
    ).rejects.toThrow("Reward bundle field rewardBoxes is not supported.");

    expect(fake.upsert).not.toHaveBeenCalled();
  });
});
