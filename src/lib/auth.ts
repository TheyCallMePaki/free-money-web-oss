import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CurrencyType, LedgerDirection, OtpChallengeStatus, UserRole } from "@prisma/client";
import { createHash, randomBytes } from "crypto";

import {
  getOtpCodeForEnvironment,
  getDemoLoginAccount,
  isDemoLoginEnabled,
  shouldExposeDevelopmentOtp,
  shouldLogDevelopmentOtp,
} from "@/lib/auth-config";
import { getEconomySettings } from "@/lib/economy-config";
import { prisma } from "@/lib/prisma";
import { retentionService } from "@/lib/retention";
import { shouldGrantSignupBonus } from "@/lib/signup-bonus";
import { WalletService } from "@/lib/wallet";

const sessionCookieName = "reward_arena_session";
const otpTtlMs = 10 * 60 * 1000;
const sessionTtlMs = 30 * 24 * 60 * 60 * 1000;
const otpMaxAttempts = 5;
const sessionCookieOptions = {
  httpOnly: true,
  path: "/",
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};

const walletService = new WalletService(prisma);

export type AuthUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export function normalizePhone(phone: string) {
  return phone.replace(/[^\d+]/g, "").trim();
}

export function validatePhone(phone: string) {
  const normalized = normalizePhone(phone);

  if (!/^\+?\d{10,15}$/.test(normalized)) {
    throw new Error("Enter a valid phone number with country code.");
  }

  return normalized.startsWith("+") ? normalized : `+${normalized}`;
}

type AuthRequestSignals = {
  deviceFingerprint?: string | null;
  ip?: string | null;
  referralCode?: string | null;
};

export async function requestOtp(phoneInput: string, signals: AuthRequestSignals = {}) {
  const phone = validatePhone(phoneInput);
  const code = getOtpCodeForEnvironment(process.env, phone);
  const challenge = await prisma.otpChallenge.create({
    data: {
      codeHash: hashOtp(phone, code),
      deviceFingerprint: normalizeOptional(signals.deviceFingerprint),
      expiresAt: new Date(Date.now() + otpTtlMs),
      phone,
      referralCode: normalizeOptional(signals.referralCode)?.toUpperCase(),
      requestIp: normalizeOptional(signals.ip),
    },
  });

  if (shouldLogDevelopmentOtp()) {
    console.info(`[auth] Development OTP for ${phone}: ${code}`);
  }

  return {
    challengeId: challenge.id,
    devOtp: shouldExposeDevelopmentOtp() ? code : null,
    phone,
  };
}

export async function verifyOtp(challengeId: string, code: string) {
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const settings = await getEconomySettings(tx);
    const challenge = await tx.otpChallenge.findUnique({ where: { id: challengeId } });

    if (!challenge || challenge.status !== OtpChallengeStatus.PENDING) {
      throw new Error("OTP challenge is not active.");
    }

    if (challenge.expiresAt <= now) {
      await tx.otpChallenge.update({
        data: { status: OtpChallengeStatus.EXPIRED },
        where: { id: challenge.id },
      });
      throw new Error("OTP has expired. Request a new code.");
    }

    const normalizedCode = code.trim();
    const matches = challenge.codeHash === hashOtp(challenge.phone, normalizedCode);
    const demoAccount = isDemoLoginEnabled() ? getDemoLoginAccount(challenge.phone) : null;

    if (!matches) {
      await tx.otpChallenge.update({
        data: {
          attempts: { increment: 1 },
          status:
            challenge.attempts + 1 >= otpMaxAttempts
              ? OtpChallengeStatus.LOCKED
              : OtpChallengeStatus.PENDING,
        },
        where: { id: challenge.id },
      });
      throw new Error("OTP code did not match.");
    }

    await tx.otpChallenge.update({
      data: {
        status: OtpChallengeStatus.VERIFIED,
        verifiedAt: now,
      },
      where: { id: challenge.id },
    });

    let user = await tx.user.findUnique({ where: { phone: challenge.phone } });
    const isNewUser = !user;

    if (!user) {
      user = await tx.user.create({
        data: {
          displayName: "New Player",
          phone: challenge.phone,
          referralCode: createReferralCode(),
          role: demoAccount?.role === "ADMIN" ? UserRole.ADMIN : UserRole.USER,
          username: createUsername(),
        },
      });
    } else if (demoAccount && user.role !== demoAccount.role) {
      user = await tx.user.update({
        data: { role: demoAccount.role },
        where: { id: user.id },
      });
    }

    await tx.wallet.upsert({
      create: { userId: user.id },
      update: {},
      where: { userId: user.id },
    });

    if (shouldGrantSignupBonus({ isNewUser, signupBonusClaimedAt: user.signupBonusClaimedAt })) {
      await walletService.applyDelta(tx, {
        amount: settings.signupBonusPoints,
        currencyType: CurrencyType.POINT,
        direction: LedgerDirection.CREDIT,
        reason: "SIGNUP_BONUS",
        sourceId: user.id,
        sourceType: "AUTH_ONBOARDING",
        userId: user.id,
      });

      user = await tx.user.update({
        data: { signupBonusClaimedAt: now },
        where: { id: user.id },
      });

      if (isNewUser) {
        await retentionService.createReferralForNewUser(
          tx,
          user.id,
          user.phone,
          challenge.referralCode,
          {
            deviceFingerprint: challenge.deviceFingerprint,
            ip: challenge.requestIp,
          },
          now,
        );
      }
    }

    await retentionService.recordLogin(tx, user.id, now);

    const sessionToken = randomBytes(32).toString("hex");

    const session = await tx.authSession.create({
      data: {
        expiresAt: new Date(Date.now() + sessionTtlMs),
        token: hashToken(sessionToken),
        userId: user.id,
      },
    });

    return {
      isNewUser,
      sessionId: session.id,
      sessionToken,
      user,
    };
  });
}

export async function setSessionCookie(sessionToken: string) {
  const cookieStore = await cookies();

  cookieStore.set(sessionCookieName, sessionToken, {
    maxAge: sessionTtlMs / 1000,
    ...sessionCookieOptions,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;

  if (token) {
    await prisma.authSession.updateMany({
      data: { revokedAt: new Date() },
      where: { revokedAt: null, token: hashToken(token) },
    });
  }

  cookieStore.set(sessionCookieName, "", {
    maxAge: 0,
    ...sessionCookieOptions,
  });
}

export async function getCurrentAuthContext() {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;

  if (!token) {
    return null;
  }

  try {
    const session = await prisma.authSession.findUnique({
      include: {
        user: {
          include: { wallet: true },
        },
      },
      where: { token: hashToken(token) },
    });

    if (!session || session.revokedAt || session.expiresAt <= new Date() || session.user.status !== "ACTIVE") {
      return null;
    }

    return {
      sessionId: session.id,
      user: session.user,
    };
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      const message = error instanceof Error ? error.message : "Unknown session lookup error.";
      console.warn(`[auth] getCurrentAuthContext returned null after session lookup failed: ${message}`);
    }

    return null;
  }
}

export async function getCurrentUser() {
  const context = await getCurrentAuthContext();

  return context?.user ?? null;
}

export async function requireCurrentUser() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

function hashOtp(phone: string, code: string) {
  return createHash("sha256")
    .update(`${phone}:${code}:${process.env.AUTH_SECRET ?? "reward-arena-dev-secret"}`)
    .digest("hex");
}

function hashToken(token: string) {
  return createHash("sha256")
    .update(`${token}:${process.env.AUTH_SECRET ?? "reward-arena-dev-secret"}`)
    .digest("hex");
}

function createUsername() {
  return `player_${randomBytes(5).toString("hex")}`;
}

function createReferralCode() {
  return randomBytes(5).toString("hex").toUpperCase();
}

function normalizeOptional(value: string | null | undefined) {
  const normalized = value?.trim();

  return normalized ? normalized : null;
}
