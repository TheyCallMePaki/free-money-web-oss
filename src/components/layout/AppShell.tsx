"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, Shield, UserRound } from "lucide-react";

import { LogoutButton } from "@/components/auth/LogoutButton";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { SoundControls } from "@/components/sound";
import { Button, WalletPill, type WalletPillBalances } from "@/components/ui";
import { navItems } from "@/data/mock";
import { cn } from "@/lib/utils";

export function AppShell({
  children,
  user,
  wallet,
}: {
  children: React.ReactNode;
  user?: {
    avatarUrl?: string | null;
    displayName: string;
    role: string;
    username: string;
  } | null;
  wallet?: WalletPillBalances | null;
}) {
  const pathname = usePathname();
  const visibleNavItems = user?.role === "ADMIN"
    ? [...navItems, { href: "/admin/audit-logs", icon: AlertTriangle, label: "Audit Logs" }]
    : navItems;

  return (
    <div className="min-h-screen bg-[#07080d] text-zinc-100">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-400/60 to-transparent" />
        <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(239,68,68,0.12),transparent_28rem),linear-gradient(180deg,rgba(255,255,255,0.055),transparent_20rem)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:48px_48px] opacity-40" />
      </div>

      <div className="relative flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-72 shrink-0 border-r border-white/10 bg-black/35 p-5 backdrop-blur-xl lg:block">
          <Brand />
          <nav className="mt-8 space-y-1">
            {visibleNavItems.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;

              return (
                <Link
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-semibold text-zinc-400 transition duration-200",
                    active
                      ? "bg-red-500 text-white shadow-[0_0_24px_rgba(239,68,68,0.28)]"
                      : "hover:bg-white/[0.06] hover:text-white hover:translate-x-0.5",
                  )}
                  href={item.href}
                  key={item.href}
                >
                  <Icon className="size-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          {user ? (
            <div className="absolute inset-x-5 bottom-5 rounded-md border border-white/10 bg-white/[0.04] p-3">
              <div className="flex items-center gap-3">
                <UserAvatar avatarUrl={user.avatarUrl} displayName={user.displayName} size="sm" username={user.username} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{user.displayName}</p>
                  <p className="mt-1 truncate text-xs text-zinc-500">@{user.username}</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link href="/profile">
                  <Button className="w-full px-2" variant="secondary">
                    <UserRound className="size-4" />
                    Profile
                  </Button>
                </Link>
                <LogoutButton className="w-full px-2" variant="secondary" />
              </div>
            </div>
          ) : null}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 border-b border-white/10 bg-[#07080d]/88 px-4 py-3 backdrop-blur-xl lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 lg:hidden">
                <Brand compact />
              </div>
              <div className="hidden lg:block">
                <p className="text-sm font-medium text-zinc-500">Season launch preview</p>
              </div>
              <div className="flex min-w-0 flex-1 items-center justify-end gap-2 lg:flex-none">
                <SoundControls compact />
                <WalletPill balances={wallet} />
                {user ? (
                  <>
                    <Link className="shrink-0" href="/profile">
                      <Button className="px-3" variant="secondary">
                        <UserAvatar avatarUrl={user.avatarUrl} displayName={user.displayName} size="sm" username={user.username} />
                        <span className="hidden sm:inline">Profile</span>
                      </Button>
                    </Link>
                    <LogoutButton className="shrink-0" variant="secondary" />
                  </>
                ) : (
                  <Link href="/login">
                    <Button variant="secondary">Login</Button>
                  </Link>
                )}
              </div>
            </div>
            <nav className="mt-3 flex gap-2 overflow-x-auto pb-1 lg:hidden">
              {visibleNavItems.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;

                return (
                  <Link
                    className={cn(
                      "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-md px-3 text-xs font-semibold text-zinc-400",
                      active ? "bg-red-500 text-white shadow-[0_0_18px_rgba(239,68,68,0.28)]" : "bg-white/[0.04]",
                    )}
                    href={item.href}
                    key={item.href}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
          <footer className="mx-auto w-full max-w-7xl px-4 pb-8 md:px-6 lg:px-8">
            <div className="flex flex-col gap-3 border-t border-white/10 pt-5 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
              <p>Reward Arena keeps Energy, Energy Shards, Coins, Points, and XP separated.</p>
              <div className="flex flex-wrap gap-3">
                <Link className="transition hover:text-white" href="/terms">Terms</Link>
                <Link className="transition hover:text-white" href="/privacy">Privacy</Link>
                <Link className="transition hover:text-white" href="/fair-use">Fair Use</Link>
                <Link className="transition hover:text-white" href="/support">Support</Link>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link className="flex items-center gap-3" href="/">
      <div className="flex size-11 items-center justify-center rounded-lg border border-red-400/30 bg-red-500/15 text-red-100 shadow-[0_0_28px_rgba(239,68,68,0.25)]">
        <Shield className="size-5" />
      </div>
      {!compact ? (
        <div>
          <p className="text-base font-black text-white">Reward Arena</p>
          <p className="text-xs font-semibold uppercase tracking-widest text-red-300">Play. Mission. Rank.</p>
        </div>
      ) : null}
    </Link>
  );
}
