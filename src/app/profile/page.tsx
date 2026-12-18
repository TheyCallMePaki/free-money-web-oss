import { BatteryCharging, CalendarDays, CircleDot, Hexagon, Mail, Pencil, Phone, Sparkles, Trophy } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import { LogoutButton } from "@/components/auth/LogoutButton";
import { CopyUserIdButton } from "@/components/profile/CopyUserIdButton";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { Badge, Button, Card, PageHeader, ProgressBar, SectionHeader, StatCard } from "@/components/ui";
import { requireCurrentUser } from "@/lib/auth";
import { getNextLevelProgress } from "@/lib/levels";
import { formatNumber } from "@/lib/utils";
import { getTotalEnergy } from "@/lib/wallet";

type ProfilePageProps = {
  searchParams?: Promise<{
    saved?: string;
  }>;
};

export default async function ProfilePage({ searchParams }: ProfilePageProps) {
  const user = await requireCurrentUser();
  const params = (await searchParams) ?? {};
  const wallet = user.wallet;
  const levelProgress = getNextLevelProgress(wallet?.xpBalance ?? 0);
  const publicId = user.id.slice(0, 8);

  return (
    <div className="space-y-8">
      <PageHeader
        actions={
          <>
            <Link href="/profile/edit">
              <Button>
                <Pencil className="size-4" />
                Edit Profile
              </Button>
            </Link>
            <LogoutButton />
          </>
        }
        description="Player identity, account info, level, Rank progress, and virtual Reward identity. One account per player."
        title="Profile"
      />
      {params.saved ? (
        <Card className="border-cyan-300/20 bg-cyan-300/10 p-4">
          <p className="text-sm font-semibold text-cyan-100">Profile saved.</p>
        </Card>
      ) : null}
      <Card glow>
        <div className="flex flex-col gap-6 md:flex-row md:items-center">
          <UserAvatar avatarUrl={user.avatarUrl} displayName={user.displayName} size="lg" username={user.username} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-black text-white">{user.displayName}</h2>
              <Badge tone={user.status === "ACTIVE" ? "red" : "neutral"}>{user.status}</Badge>
              <Badge>Level {wallet?.level ?? 1}</Badge>
              {!user.profileCompletedAt ? <Badge tone="gold">Profile Incomplete</Badge> : null}
            </div>
            <p className="mt-2 text-sm text-zinc-400">@{user.username} · Public ID {publicId}</p>
            <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              XP drives level and Rank. Campaign entries use Points only.
            </p>
            <ProgressBar className="mt-5" value={levelProgress.progress} tone="gold" />
            <div className="mt-5 flex flex-wrap gap-2">
              <CopyUserIdButton userId={user.id} />
              <Link href="/profile/edit">
                <Button type="button" variant="secondary">
                  <Pencil className="size-4" />
                  Edit Profile
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </Card>
      <section className="grid gap-4 md:grid-cols-3">
        <StatCard detail={levelProgress.name} icon={Sparkles} label="XP" tone="gold" value={formatNumber(wallet?.xpBalance ?? 0)} />
        <StatCard detail={`${formatNumber(levelProgress.xpToNextLevel)} XP to next level`} icon={Trophy} label="Rank Progress" value={`${Math.round(levelProgress.progress)}%`} />
        <StatCard detail="One account per player" icon={CalendarDays} label="Joined" tone="cyan" value={formatProfileDate(user.createdAt)} />
      </section>
      <section className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <SectionHeader description="Private account details visible to you." title="Account Info" />
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoRow icon={Phone} label="Login phone" value={user.phone} />
            <InfoRow icon={Mail} label="Email" value={user.email ?? "Not set"} />
            <InfoRow label="Birth date" value={user.birthDate ? formatFullDate(user.birthDate) : "Not set"} />
            <InfoRow label="Location" value={formatLocation(user.city, user.country)} />
            <InfoRow label="Contact phone" value={user.contactPhone ?? "Not set"} />
            <InfoRow label="Referral code" value={user.referralCode} />
          </div>
          {user.bio ? (
            <div className="mt-4 rounded-md border border-white/10 bg-white/[0.04] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Bio</p>
              <p className="mt-2 text-sm leading-6 text-zinc-300">{user.bio}</p>
            </div>
          ) : null}
        </Card>
        <Card>
          <SectionHeader description="Separate balances for play, Campaign entries, and progression." title="Wallet Summary" />
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoRow icon={BatteryCharging} label="Energy total" value={formatNumber(wallet ? getTotalEnergy(wallet) : 0)} />
            <InfoRow label="Base Energy" value={formatNumber(wallet?.baseEnergy ?? 0)} />
            <InfoRow label="Bonus Energy" value={formatNumber(wallet?.bonusEnergy ?? 0)} />
            <InfoRow icon={BatteryCharging} label="Energy Shards" value={formatNumber(wallet?.energyShardBalance ?? 0)} />
            <InfoRow icon={CircleDot} label="Coins" value={formatNumber(wallet?.coinBalance ?? 0)} />
            <InfoRow icon={Hexagon} label="Points" value={formatNumber(wallet?.pointBalance ?? 0)} />
            <InfoRow icon={Sparkles} label="XP / Level" value={`${formatNumber(wallet?.xpBalance ?? 0)} XP · Level ${wallet?.level ?? 1}`} />
          </div>
        </Card>
      </section>
      <Card>
        <SectionHeader description="Profile cosmetics and titles are ideal early virtual rewards." title="Reward Identity" />
        <div className="grid gap-4 md:grid-cols-3">
          {["Red Glow Frame", "Season Scout", "Daily Streak Badge"].map((item) => (
            <div className="rounded-md border border-white/10 bg-white/[0.04] p-4" key={item}>
              <p className="font-bold text-white">{item}</p>
              <p className="mt-2 text-sm text-zinc-500">Virtual profile item</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon?: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-md border border-white/10 bg-white/[0.04] p-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
        {Icon ? <Icon className="size-3.5 text-red-300" /> : null}
        {label}
      </div>
      <p className="mt-2 break-words text-sm font-semibold text-white">{value}</p>
    </div>
  );
}

function formatProfileDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
  }).format(date);
}

function formatFullDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatLocation(city: string | null, country: string | null) {
  return [city, country].filter(Boolean).join(", ") || "Not set";
}
