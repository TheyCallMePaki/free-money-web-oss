import { describe, expect, it } from "vitest";

import {
  areDemoToolsEnabled,
  developmentOtpCode,
  getDemoLoginAccount,
  getOtpCodeForEnvironment,
  shouldExposeDevelopmentOtp,
  shouldLogDevelopmentOtp,
} from "./auth-config";

describe("auth OTP configuration", () => {
  it("uses the fixed development OTP by default", () => {
    const env = { NODE_ENV: "development" };

    expect(developmentOtpCode).toBe("123456");
    expect(getOtpCodeForEnvironment(env)).toBe("123456");
    expect(shouldExposeDevelopmentOtp(env)).toBe(true);
    expect(shouldLogDevelopmentOtp(env)).toBe(true);
  });

  it("never exposes mock OTP in production", () => {
    const env = {
      MOCK_OTP_CODE: "123456",
      NODE_ENV: "production",
      SMS_PROVIDER_CONFIGURED: "true",
    };

    expect(shouldExposeDevelopmentOtp(env)).toBe(false);
    expect(shouldLogDevelopmentOtp(env)).toBe(false);
    expect(getOtpCodeForEnvironment(env)).toMatch(/^\d{6}$/);
  });

  it("blocks production OTP requests when SMS is not configured", () => {
    expect(() => getOtpCodeForEnvironment({ NODE_ENV: "production" })).toThrow(
      "Login is temporarily unavailable. SMS provider is not configured.",
    );
  });

  it("allows configured demo accounts in development only", () => {
    const env = {
      DEMO_ADMIN_CODE: "654321",
      DEMO_ADMIN_PHONE: "989000000001",
      ENABLE_DEMO_LOGIN: "true",
      NODE_ENV: "development",
    };

    expect(getOtpCodeForEnvironment(env, "+989000000001")).toBe("654321");
    expect(getDemoLoginAccount("+989000000001", env)).toMatchObject({ role: "ADMIN" });
    expect(getDemoLoginAccount("+989000000002", env)).toBeNull();

    const production = { ...env, NODE_ENV: "production" };
    expect(getDemoLoginAccount("+989000000001", production)).toBeNull();
    expect(areDemoToolsEnabled(production)).toBe(false);
    expect(() => getOtpCodeForEnvironment(production, "+989000000001")).toThrow(
      "Login is temporarily unavailable. SMS provider is not configured.",
    );
  });

  it("enables demo tools with either demo env flag", () => {
    expect(areDemoToolsEnabled({ ENABLE_DEMO_LOGIN: "true" })).toBe(true);
    expect(areDemoToolsEnabled({ DEMO_TOOLS_ENABLED: "true" })).toBe(true);
    expect(areDemoToolsEnabled({})).toBe(false);
  });
});
