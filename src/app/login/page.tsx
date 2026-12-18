import { AlertCircle, KeyRound, Phone } from "lucide-react";

import { requestOtpAction, verifyOtpAction } from "@/app/login/actions";
import { LoginSubmitButton } from "@/app/login/LoginSubmitButton";
import { Badge, Card, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";

type LoginPageProps = {
  searchParams?: Promise<{
    challengeId?: string;
    error?: string;
    mockOtp?: string;
    phone?: string;
    referralCode?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const user = await getCurrentUser();
  const params = (await searchParams) ?? {};
  const isDevelopment = process.env.NODE_ENV !== "production";
  const phoneValue = params.phone ?? "";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        description={
          isDevelopment
            ? "Use any valid phone number. Development login shows and logs the OTP after you request it."
            : "Use your phone number to request a secure one-time code."
        }
        title="Phone Login"
      />

      {user ? (
        <Card>
          <Badge tone="cyan">Active Session</Badge>
          <p className="mt-4 text-sm text-zinc-300">
            Signed in as <span className="font-semibold text-white">{user.phone}</span>.
          </p>
        </Card>
      ) : null}

      <Card glow>
        {params.error ? (
          <div className="mb-5 flex gap-3 rounded-md border border-red-400/20 bg-red-500/10 p-3 text-sm font-semibold text-red-100">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <p>{params.error}</p>
          </div>
        ) : null}

        {!params.challengeId ? (
          <form action={requestOtpAction} className="space-y-5">
            <div>
              <label className="text-sm font-semibold text-white" htmlFor="phone">
                Phone number
              </label>
              <div className="mt-2 flex items-center gap-3 rounded-md border border-white/10 bg-black/30 px-3">
                <Phone className="size-4 text-red-300" />
                <input
                  className="min-h-12 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"
                  defaultValue={phoneValue}
                  id="phone"
                  name="phone"
                  placeholder={isDevelopment ? "09123456789" : "+15551234567"}
                  required
                  type="tel"
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-semibold text-white" htmlFor="referralCode">
                Referral code
              </label>
              <div className="mt-2 rounded-md border border-white/10 bg-black/30 px-3">
                <input
                  className="min-h-12 w-full bg-transparent text-sm uppercase text-white outline-none placeholder:text-zinc-600"
                  defaultValue={params.referralCode ?? ""}
                  id="referralCode"
                  name="referralCode"
                  placeholder="Optional"
                />
              </div>
            </div>
            {isDevelopment ? (
              <p className="rounded-md border border-cyan-300/20 bg-cyan-400/[0.08] px-3 py-2 text-sm text-cyan-100">
                Local helper: enter <span className="font-black">09123456789</span>, then use OTP{" "}
                <span className="font-black">123456</span>.
              </p>
            ) : null}
            <LoginSubmitButton pendingLabel="Sending code...">Send OTP</LoginSubmitButton>
          </form>
        ) : (
          <form action={verifyOtpAction} className="space-y-5">
            <input name="challengeId" type="hidden" value={params.challengeId} />
            <input name="phone" type="hidden" value={phoneValue} />
            <input name="referralCode" type="hidden" value={params.referralCode ?? ""} />
            <div className="rounded-md border border-white/10 bg-white/[0.04] p-3 text-sm text-zinc-300">
              Code sent to <span className="font-semibold text-white">{phoneValue}</span>.
            </div>
            <div>
              <label className="text-sm font-semibold text-white" htmlFor="code">
                OTP code
              </label>
              <div className="mt-2 flex items-center gap-3 rounded-md border border-white/10 bg-black/30 px-3">
                <KeyRound className="size-4 text-red-300" />
                <input
                  autoComplete="one-time-code"
                  className="min-h-12 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"
                  id="code"
                  inputMode="numeric"
                  maxLength={6}
                  name="code"
                  placeholder="123456"
                  required
                />
              </div>
              {isDevelopment && params.mockOtp ? (
                <p className="mt-3 rounded-md border border-red-400/20 bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-100">
                  Development OTP: {params.mockOtp}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <LoginSubmitButton pendingLabel="Verifying...">Verify OTP</LoginSubmitButton>
            </div>
          </form>
        )}
        {params.challengeId ? (
          <form action={requestOtpAction} className="mt-3">
            <input name="phone" type="hidden" value={phoneValue} />
            <input name="referralCode" type="hidden" value={params.referralCode ?? ""} />
            <LoginSubmitButton pendingLabel="Sending again..." variant="secondary">
              Resend Code
            </LoginSubmitButton>
          </form>
        ) : null}
      </Card>
    </div>
  );
}
