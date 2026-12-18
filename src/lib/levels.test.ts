import { describe, expect, it } from "vitest";

import { calculateLevelFromXp, getLevelName, getNextLevelProgress, getXpRequiredForLevel } from "./levels";

describe("level progression", () => {
  it("keeps XP progression separate from campaign entry value", () => {
    expect(getXpRequiredForLevel(1)).toBe(0);
    expect(getXpRequiredForLevel(5)).toBe(2000);
    expect(calculateLevelFromXp(1999)).toBe(4);
    expect(calculateLevelFromXp(2000)).toBe(5);
  });

  it("uses the approved milestone names", () => {
    expect(getLevelName(1)).toBe("Rookie");
    expect(getLevelName(5)).toBe("Red Player");
    expect(getLevelName(10)).toBe("Black Challenger");
    expect(getLevelName(20)).toBe("Elite");
    expect(getLevelName(35)).toBe("Master");
    expect(getLevelName(50)).toBe("Legend");
  });

  it("reports bounded progress to the next level", () => {
    const progress = getNextLevelProgress(2000);

    expect(progress.level).toBe(5);
    expect(progress.progress).toBeGreaterThanOrEqual(0);
    expect(progress.progress).toBeLessThanOrEqual(100);
    expect(progress.xpToNextLevel).toBe(1000);
  });
});
