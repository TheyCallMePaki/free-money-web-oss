"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";

import { logAdminAction } from "@/lib/admin-audit";
import { getDemoLoginAccount, isDemoLoginEnabled } from "@/lib/auth-config";
import { clearSessionCookie, getCurrentAuthContext, requestOtp, setSessionCookie, verifyOtp } from "@/lib/auth";

export async function requestOtpAction(formData: FormData) {
  const phone = String(formData.get("phone") ?? "");
  const referralCode = String(formData.get("referralCode") ?? "");
  const requestHeaders = await headers();
  let redirectPath = "/login";

  try {
    const result = await requestOtp(phone, {
      deviceFingerprint: requestHeaders.get("user-agent"),
      ip: requestHeaders.get("x-forwarded-for")?.split(",")[0] ?? requestHeaders.get("x-real-ip"),
      referralCode,
    });
    const params = new URLSearchParams({
      challengeId: result.challengeId,
      phone: result.phone,
    });

    if (referralCode) {
      params.set("referralCode", referralCode);
    }

    if (result.devOtp) {
      params.set("mockOtp", result.devOtp);
    }

    redirectPath = `/login?${params.toString()}`;
  } catch (error) {
    if (isAdminPhoneAttempt(phone)) {
      await logAdminAction({
        action: "ADMIN_LOGIN_FAILED",
        actorPhone: phone,
        metadata: {
          demoLoginEnabled: isDemoLoginEnabled(),
          phone,
          stage: "REQUEST_OTP",
        },
        severity: "WARNING",
      });
    }

    const params = new URLSearchParams({
      error: error instanceof Error ? error.message : "OTP could not be requested.",
    });

    if (phone) {
      params.set("phone", phone);
    }

    if (referralCode) {
      params.set("referralCode", referralCode);
    }

    redirectPath = `/login?${params.toString()}`;
  }

  redirect(redirectPath);
}

export async function verifyOtpAction(formData: FormData) {
  const challengeId = String(formData.get("challengeId") ?? "");
  const code = String(formData.get("code") ?? "");
  const phone = String(formData.get("phone") ?? "");
  const referralCode = String(formData.get("referralCode") ?? "");
  let redirectPath = "/";

  try {
    const result = await verifyOtp(challengeId, code);

    await setSessionCookie(result.sessionToken);

    if (result.user.role === "ADMIN") {
      await logAdminAction({
        action: "ADMIN_LOGIN_SUCCESS",
        actorPhone: result.user.phone,
        actorRole: result.user.role,
        actorUserId: result.user.id,
        metadata: {
          demoLoginEnabled: isDemoLoginEnabled(),
          isNewUser: result.isNewUser,
          phone: result.user.phone,
        },
        sessionId: result.sessionId,
        severity: "INFO",
      });
      redirectPath = "/admin";
    } else if (result.isNewUser || !result.user.profileCompletedAt) {
      redirectPath = "/onboarding";
    }
  } catch (error) {
    if (isAdminPhoneAttempt(phone)) {
      await logAdminAction({
        action: "ADMIN_LOGIN_FAILED",
        actorPhone: phone,
        metadata: {
          demoLoginEnabled: isDemoLoginEnabled(),
          phone,
          stage: "VERIFY_OTP",
        },
        severity: "WARNING",
      });
    }

    const params = new URLSearchParams({
      challengeId,
      error: error instanceof Error ? error.message : "OTP could not be verified.",
    });

    if (phone) {
      params.set("phone", phone);
    }

    if (referralCode) {
      params.set("referralCode", referralCode);
    }

    redirect(`/login?${params.toString()}`);
  }

  redirect(redirectPath);
}

export async function logoutAction() {
  const context = await getCurrentAuthContext();
  await clearSessionCookie();

  if (context?.user.role === "ADMIN") {
    await logAdminAction({
      action: "ADMIN_LOGOUT",
      actorPhone: context.user.phone,
      actorRole: context.user.role,
      actorUserId: context.user.id,
      sessionId: context.sessionId,
      severity: "INFO",
    });
  }

  redirect("/login");
}

function isAdminPhoneAttempt(phone: string) {
  return getDemoLoginAccount(phone)?.role === "ADMIN";
}
