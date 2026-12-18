import { describe, expect, it } from "vitest";

import { economyDefaults } from "./economy";
import { shouldGrantSignupBonus } from "./signup-bonus";

describe("signup bonus", () => {
  it("grants the signup bonus only for a new user without a prior claim", () => {
    expect(shouldGrantSignupBonus({ isNewUser: true, signupBonusClaimedAt: null })).toBe(true);
    expect(shouldGrantSignupBonus({ isNewUser: false, signupBonusClaimedAt: null })).toBe(false);
    expect(shouldGrantSignupBonus({ isNewUser: true, signupBonusClaimedAt: new Date() })).toBe(false);
  });

  it("keeps the signup bonus at exactly 10 Points", () => {
    expect(economyDefaults.signupBonusPoints).toBe(10);
  });
});
