import { randomInt } from "node:crypto";

export const developmentOtpCode = "123456";

type AuthEnvironment = {
  ADMIN_UNLIMITED_ACCESS?: string;
  DEMO_ADMIN_CODE?: string;
  DEMO_ADMIN_PHONE?: string;
  DEMO_LOGIN_CODE?: string;
  DEMO_LOGIN_PHONE?: string;
  DEMO_TOOLS_ENABLED?: string;
  ENABLE_DEMO_LOGIN?: string;
  MOCK_OTP_CODE?: string;
  NODE_ENV?: string;
  SMS_PROVIDER_CONFIGURED?: string;
};

export type DemoLoginRole = "ADMIN" | "USER";

export function isDevelopmentEnvironment(env: AuthEnvironment = process.env) {
  return env.NODE_ENV !== "production";
}

export function getOtpCodeForEnvironment(env: AuthEnvironment = process.env, phone?: string) {
  if (isDevelopmentEnvironment(env)) {
    const demoAccount = phone ? getDemoLoginAccount(phone, env) : null;
    return demoAccount?.code ?? env.MOCK_OTP_CODE ?? developmentOtpCode;
  }

  if (!isSmsProviderConfigured(env)) {
    throw new Error("Login is temporarily unavailable. SMS provider is not configured.");
  }

  return createSixDigitOtp();
}

export function shouldExposeDevelopmentOtp(env: AuthEnvironment = process.env) {
  return isDevelopmentEnvironment(env);
}

export function shouldLogDevelopmentOtp(env: AuthEnvironment = process.env) {
  return isDevelopmentEnvironment(env);
}

export function isSmsProviderConfigured(env: AuthEnvironment = process.env) {
  return env.SMS_PROVIDER_CONFIGURED === "true";
}

export function isDemoLoginEnabled(env: AuthEnvironment = process.env) {
  return isDevelopmentEnvironment(env) && env.ENABLE_DEMO_LOGIN === "true";
}

export function areDemoToolsEnabled(env: AuthEnvironment = process.env) {
  return isDevelopmentEnvironment(env) &&
    (env.ENABLE_DEMO_LOGIN === "true" || env.DEMO_TOOLS_ENABLED === "true");
}

export function isAdminUnlimitedAccessEnabled(env: AuthEnvironment = process.env) {
  if (env.ADMIN_UNLIMITED_ACCESS === "true") {
    return true;
  }

  if (env.ADMIN_UNLIMITED_ACCESS === "false") {
    return false;
  }

  return isDemoLoginEnabled(env);
}

export function getDemoLoginAccount(phone: string, env: AuthEnvironment = process.env) {
  if (!isDemoLoginEnabled(env)) {
    return null;
  }

  const normalizedPhone = normalizeComparablePhone(phone);
  const adminPhone = normalizeComparablePhone(env.DEMO_ADMIN_PHONE ?? "");
  const userPhone = normalizeComparablePhone(env.DEMO_LOGIN_PHONE ?? "");

  if (adminPhone && normalizedPhone === adminPhone) {
    return {
      code: env.DEMO_ADMIN_CODE ?? developmentOtpCode,
      phone: adminPhone,
      role: "ADMIN" as DemoLoginRole,
    };
  }

  if (userPhone && normalizedPhone === userPhone) {
    return {
      code: env.DEMO_LOGIN_CODE ?? developmentOtpCode,
      phone: userPhone,
      role: "USER" as DemoLoginRole,
    };
  }

  return null;
}

function createSixDigitOtp() {
  return String(randomInt(100000, 1000000));
}

function normalizeComparablePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");

  if (digits.startsWith("00")) {
    return digits.slice(2);
  }

  return digits;
}
