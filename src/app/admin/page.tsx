import {
  CampaignStatus,
  CampaignType,
  CampaignWinnerStatus,
  CurrencyType,
  FraudSeverity,
  GameStatus,
  LedgerDirection,
  MissionStatus,
  MissionType,
  PrizeType,
  RewardedAdType,
  TaskStatus,
  TaskVerificationType,
} from "@prisma/client";
import type { ComponentType, ReactNode } from "react";
import {
  AlertTriangle,
  BatteryCharging,
  CirclePlay,
  ClipboardList,
  Flag,
  Gift,
  ListFilter,
  Lock,
  Settings,
  ShieldAlert,
  Trophy,
  Users,
  WalletCards,
} from "lucide-react";
import Link from "next/link";

import {
  addFraudNoteAction,
  adjustWalletAction,
  createFraudFlagAction,
  reviewTaskCompletionAction,
  resolveFraudFlagAction,
  runFraudScanAction,
  selectCampaignWinnerAction,
  updateAdRewardConfigAction,
  updateCampaignStatusAction,
  updateEconomyConfigAction,
  updateGameAction,
  updateUserModerationAction,
  updateWinnerStatusAction,
  upsertCampaignAction,
  upsertEnergyPackAction,
  upsertMissionAction,
  upsertTaskAction,
} from "@/app/admin/actions";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { Badge, Button, Card, DataTable, PageHeader, SectionHeader, StatCard } from "@/components/ui";
import { requireAdminWithAudit } from "@/lib/admin-auth";
import { isAdminUnlimitedAccessEnabled } from "@/lib/auth-config";
import { economyConfigDefinitions, getCampaignEntryDefaults, getEconomySettings } from "@/lib/economy-config";
import { gameCatalog, resolveGameAvailability } from "@/lib/game-rules";
import { prisma } from "@/lib/prisma";
import { getTotalEnergy } from "@/lib/wallet";

type AdminPageProps = {
  searchParams?: Promise<{
    currency?: string;
    message?: string;
    q?: string;
    reason?: string;
    userId?: string;
  }>;
};

export default async function AdminPage({ searchParams }: AdminPageProps) {
  await requireAdminWithAudit("ADMIN_ROUTE_ACCESS", {
    metadata: { path: "/admin" },
    resourceId: "/admin",
    resourceType: "page",
  });
  const params = (await searchParams) ?? {};

  const now = new Date();
  const todayStart = startOfToday(now);
  const settings = await getEconomySettings();
  const campaignEntryDefaults = getCampaignEntryDefaults(settings);
  const userSearch = params.q?.trim() ?? "";
  const ledgerWhere = buildLedgerWhere(params, todayStart);

  const [
    totalUsers,
    activeUsersToday,
    gamesPlayedToday,
    pointsCreatedToday,
    pointsSpentToday,
    coinsCreatedToday,
    energySpentToday,
    campaignEntriesToday,
    suspiciousUsers,
    activeCampaigns,
    configs,
    users,
    ledgerEntries,
    games,
    gameSessions,
    suspiciousScores,
    missions,
    campaigns,
    campaignEntryCounts,
    winners,
    adConfigs,
    energyPacks,
    energyPurchases,
    tasks,
    taskCompletions,
    fraudFlags,
    auditLogs,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.dailyUserState.count({ where: { date: todayStart, loginClaimed: true } }),
    prisma.gameSession.count({ where: { startedAt: { gte: todayStart } } }),
    sumLedger({ currencyType: CurrencyType.POINT, direction: LedgerDirection.CREDIT, since: todayStart }),
    sumLedger({ currencyType: CurrencyType.POINT, direction: LedgerDirection.DEBIT, since: todayStart }),
    sumLedger({ currencyType: CurrencyType.COIN, direction: LedgerDirection.CREDIT, since: todayStart }),
    sumLedger({ currencyType: CurrencyType.ENERGY, direction: LedgerDirection.DEBIT, since: todayStart }),
    prisma.campaignEntry.aggregate({
      _sum: { entryCount: true },
      where: { createdAt: { gte: todayStart } },
    }),
    prisma.fraudFlag.groupBy({
      by: ["userId"],
      where: { resolved: false },
    }),
    prisma.campaign.count({ where: { status: CampaignStatus.ACTIVE } }),
    prisma.economyConfig.findMany({ orderBy: { key: "asc" } }),
    prisma.user.findMany({
      include: {
        authSessions: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        wallet: true,
      },
      orderBy: { createdAt: "desc" },
      take: 10,
      where: userSearch
        ? {
            OR: [
              { username: { contains: userSearch, mode: "insensitive" } },
              { displayName: { contains: userSearch, mode: "insensitive" } },
              { phone: { contains: userSearch } },
            ],
          }
        : undefined,
    }),
    prisma.ledgerEntry.findMany({
      include: { user: { select: { username: true } } },
      orderBy: { createdAt: "desc" },
      take: 30,
      where: ledgerWhere,
    }),
    prisma.game.findMany({ orderBy: { title: "asc" } }),
    prisma.gameSession.findMany({
      include: { game: true, user: { select: { username: true } } },
      orderBy: { startedAt: "desc" },
      take: 8,
    }),
    prisma.gameSession.findMany({
      include: { game: true, user: { select: { username: true } } },
      orderBy: { score: "desc" },
      take: 8,
      where: { score: { gte: 1300 } },
    }),
    prisma.mission.findMany({ orderBy: [{ type: "asc" }, { title: "asc" }], take: 16 }),
    prisma.campaign.findMany({ orderBy: { startsAt: "desc" }, take: 12 }),
    prisma.campaignEntry.groupBy({ _sum: { entryCount: true }, by: ["campaignId"] }),
    prisma.campaignWinner.findMany({
      include: { campaign: true, user: { select: { username: true } } },
      orderBy: { selectedAt: "desc" },
      take: 8,
    }),
    prisma.adRewardConfig.findMany({ orderBy: { durationSeconds: "asc" } }),
    prisma.energyPack.findMany({ orderBy: { shardAmount: "asc" } }),
    prisma.energyPurchase.findMany({
      include: { pack: true, user: { select: { username: true } } },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
    prisma.task.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.taskCompletion.findMany({
      include: { task: true, user: { select: { username: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.fraudFlag.findMany({
      include: { user: { select: { username: true } } },
      orderBy: [{ resolved: "asc" }, { createdAt: "desc" }],
      take: 16,
    }),
    prisma.adminAuditLog.findMany({
      include: { actorUser: { select: { username: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const managedGames = buildManagedGames(games);
  const configsByKey = new Map(configs.map((config) => [config.key, config]));
  const entriesByCampaign = new Map(
    campaignEntryCounts.map((entry) => [entry.campaignId, entry._sum.entryCount ?? 0]),
  );
  const economySummary = buildEconomySummary({
    energySpentToday,
    openFlags: suspiciousUsers.length,
    pointsCreatedToday,
    pointsSpentToday,
  });

  return (
    <div className="space-y-8">
      <PageHeader
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/audit-logs">
              <Button variant="secondary">
                <AlertTriangle className="size-4" />
                Audit Logs
              </Button>
            </Link>
            <LogoutButton />
          </div>
        }
        description="Owner controls for economy settings, player review, Campaign operations, rewards, and integrity checks."
        title="Admin Dashboard"
      />

      <Card className="border-cyan-300/20 bg-cyan-300/10 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="cyan">Admin Test Mode</Badge>
          <p className="text-sm font-semibold text-cyan-100">
            Unlimited admin access is {isAdminUnlimitedAccessEnabled() ? "active" : "disabled"}. Actions are logged.
          </p>
        </div>
      </Card>

      {params.message ? (
        <Card className="border-red-400/20 bg-red-500/10 p-4">
          <p className="text-sm font-semibold text-red-100">{params.message}</p>
        </Card>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <StatCard detail="All time" icon={Users} label="Total Users" value={formatNumber(totalUsers)} />
        <StatCard detail="Login state" label="Active Today" value={formatNumber(activeUsersToday)} />
        <StatCard detail="Sessions" icon={CirclePlay} label="Games Today" value={formatNumber(gamesPlayedToday)} />
        <StatCard detail="Created today" label="Points Created" tone="violet" value={formatNumber(pointsCreatedToday)} />
        <StatCard detail="Spent today" label="Points Spent" value={formatNumber(pointsSpentToday)} />
        <StatCard detail="Created today" label="Coins Created" tone="cyan" value={formatNumber(coinsCreatedToday)} />
        <StatCard detail="Spent today" label="Energy Spent" value={formatNumber(energySpentToday)} />
        <StatCard detail="Today" icon={Gift} label="Campaign Entries" value={formatNumber(campaignEntriesToday._sum.entryCount ?? 0)} />
        <StatCard detail="Open flags" icon={ShieldAlert} label="Suspicious Users" tone="red" value={formatNumber(suspiciousUsers.length)} />
        <StatCard detail="Live Campaigns" icon={Trophy} label="Active Campaigns" tone="cyan" value={formatNumber(activeCampaigns)} />
      </section>

      <Card>
        <SectionHeader
          action={<Badge tone={economySummary.tone}>{economySummary.label}</Badge>}
          description="Compares today's Points creation, spending, Energy usage, and open review load."
          title="Economy Health Summary"
        />
        <p className="text-sm leading-6 text-zinc-300">{economySummary.copy}</p>
      </Card>

      <AdminSection
        action={
          <form action="/admin" className="flex flex-wrap gap-2">
            <input
              className="h-10 rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none"
              defaultValue={userSearch}
              name="q"
              placeholder="Search users"
            />
            <Button type="submit" variant="secondary">
              <ListFilter className="size-4" />
              Search
            </Button>
          </form>
        }
        icon={Users}
        title="User Management"
      >
        <div className="grid gap-4 xl:grid-cols-2">
          {users.map((managedUser) => (
            <div className="rounded-md border border-white/10 bg-white/[0.04] p-4" key={managedUser.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={managedUser.status === "ACTIVE" ? "cyan" : "red"}>{managedUser.status}</Badge>
                    {managedUser.pointsLocked ? <Badge tone="red">Points Review</Badge> : null}
                    {managedUser.campaignEntryBlocked ? <Badge tone="red">Campaign Block</Badge> : null}
                    {managedUser.hideFromLeaderboard ? <Badge tone="neutral">Hidden Rank</Badge> : null}
                  </div>
                  <h3 className="mt-3 text-lg font-black text-white">{managedUser.username}</h3>
                  <p className="text-sm text-zinc-500">{managedUser.displayName} · {managedUser.phone}</p>
                </div>
                <WalletCards className="size-5 text-red-200" />
              </div>
              <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                <Metric label="Email" value={managedUser.email ?? "Not set"} />
                <Metric label="Profile" value={managedUser.profileCompletedAt ? "Complete" : "Incomplete"} />
                <Metric label="Location" value={[managedUser.city, managedUser.country].filter(Boolean).join(", ") || "Not set"} />
                <Metric label="Last Session" value={managedUser.authSessions[0] ? formatDate(managedUser.authSessions[0].createdAt) : "None"} />
              </div>
              <div className="mt-4 grid gap-2 text-sm sm:grid-cols-5">
                <Metric label="Energy" value={managedUser.wallet ? getTotalEnergy(managedUser.wallet) : 0} />
                <Metric label="Coins" value={managedUser.wallet?.coinBalance ?? 0} />
                <Metric label="Points" value={managedUser.wallet?.pointBalance ?? 0} />
                <Metric label="XP" value={managedUser.wallet?.xpBalance ?? 0} />
                <Metric label="Level" value={managedUser.wallet?.level ?? 1} />
              </div>
              <form action={updateUserModerationAction} className="mt-4 flex flex-wrap gap-2">
                <input name="userId" type="hidden" value={managedUser.id} />
                {[
                  ["LOCK", "Lock"],
                  ["BAN", "Ban"],
                  ["UNLOCK", "Unlock"],
                  ["LOCK_POINTS", "Lock Points"],
                  ["UNLOCK_POINTS", "Unlock Points"],
                  ["BLOCK_CAMPAIGN_ENTRY", "Block Campaign"],
                  ["ALLOW_CAMPAIGN_ENTRY", "Allow Campaign"],
                  ["HIDE_LEADERBOARD", "Hide Rank"],
                  ["SHOW_LEADERBOARD", "Show Rank"],
                  ["ROLE_USER", "Set User"],
                  ["ROLE_ADMIN", "Set Admin"],
                ].map(([value, label]) => (
                  <Button key={value} name="moderationAction" type="submit" value={value} variant={value === "BAN" ? "danger" : "secondary"}>
                    {label}
                  </Button>
                ))}
              </form>
              <form action={addFraudNoteAction} className="mt-3 flex gap-2">
                <input name="userId" type="hidden" value={managedUser.id} />
                <input
                  className="min-w-0 flex-1 rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none"
                  defaultValue={managedUser.fraudNote ?? ""}
                  name="note"
                  placeholder="Fraud note"
                />
                <Button type="submit" variant="secondary">Save Note</Button>
              </form>
              <Button className="mt-3 w-full" disabled title="Admin profile editing is coming soon." type="button" variant="secondary">
                Edit Profile Coming Soon
              </Button>
            </div>
          ))}
        </div>
      </AdminSection>

      <AdminSection icon={Settings} title="Economy Config">
        <div className="grid gap-4 lg:grid-cols-2">
          {(Object.keys(economyConfigDefinitions) as Array<keyof typeof economyConfigDefinitions>).map((key) => {
            const [kind, fallback, description] = economyConfigDefinitions[key];
            const stored = configsByKey.get(key);
            const value = stored?.value ?? fallback;

            return (
              <form action={updateEconomyConfigAction} className="rounded-md border border-white/10 bg-white/[0.04] p-4" key={key}>
                <input name="key" type="hidden" value={key} />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-white">{key}</h3>
                    <p className="mt-1 text-xs text-zinc-500">{description}</p>
                  </div>
                  <Badge tone={kind === "json" ? "gold" : "cyan"}>{kind}</Badge>
                </div>
                {kind === "json" ? (
                  <textarea
                    className="mt-3 min-h-32 w-full rounded-md border border-white/10 bg-black/30 p-3 font-mono text-xs text-white outline-none"
                    name="value"
                    defaultValue={JSON.stringify(value, null, 2)}
                  />
                ) : kind === "boolean" ? (
                  <label className="mt-3 flex items-center gap-2 text-sm text-zinc-300">
                    <input name="value" type="checkbox" defaultChecked={Boolean(value)} />
                    Enabled
                  </label>
                ) : (
                  <input
                    className="mt-3 h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none"
                    name="value"
                    defaultValue={String(value)}
                    inputMode="numeric"
                  />
                )}
                <Button className="mt-3" type="submit" variant="secondary">Save Config</Button>
              </form>
            );
          })}
        </div>
      </AdminSection>

      <AdminSection icon={BatteryCharging} title="Energy Shard Store">
        <div className="mb-5 grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="rounded-md border border-white/10 bg-white/[0.04] p-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone={settings.energyStoreEnabled ? "cyan" : "neutral"}>
                Store {settings.energyStoreEnabled ? "Enabled" : "Disabled"}
              </Badge>
              <Badge tone={settings.energyStoreMockPurchasesEnabled ? "gold" : "neutral"}>
                Mock {settings.energyStoreMockPurchasesEnabled ? "Enabled" : "Disabled"}
              </Badge>
            </div>
            <p className="mt-3 text-sm leading-6 text-zinc-400">
              Pack controls only save names, descriptions, prices, enabled state, and Energy Shard amounts. There are no pack fields for Points, Coins, Campaign entries, reward chances, discounts, or reward boxes.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <BooleanConfigForm
              description="Controls whether players can see and use the Energy Shard Store surface."
              enabled={settings.energyStoreEnabled}
              label="Energy Store"
              name="energyStoreEnabled"
            />
            <BooleanConfigForm
              description="Development-only mock purchases. Production still blocks mock completion."
              enabled={settings.energyStoreMockPurchasesEnabled}
              label="Mock Purchases"
              name="energyStoreMockPurchasesEnabled"
            />
          </div>
        </div>
        <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-3">
            {energyPacks.map((pack) => (
              <EnergyPackForm key={pack.id} pack={pack} />
            ))}
          </div>
          <div>
            <DataTable
              columns={["User", "Pack", "Shards", "Status", "Provider", "Created"]}
              rows={energyPurchases.map((purchase) => [
                purchase.user.username,
                purchase.pack.title,
                purchase.shardAmount,
                purchase.status,
                purchase.provider,
                formatDate(purchase.createdAt),
              ])}
            />
            {!energyPurchases.length ? (
              <p className="mt-3 text-xs text-zinc-500">Purchase history placeholder. No Energy Shard purchases yet.</p>
            ) : null}
          </div>
        </div>
      </AdminSection>

      <AdminSection icon={CirclePlay} title="Mock Reward Videos">
        <div className="grid gap-4 lg:grid-cols-3">
          {adConfigs.map((config) => (
            <form action={updateAdRewardConfigAction} className="rounded-md border border-white/10 bg-white/[0.04] p-4" key={config.id}>
              <input name="adType" type="hidden" value={config.adType} />
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-bold text-white">{rewardVideoLabel(config.adType)}</h3>
                <Badge tone={config.enabled ? "cyan" : "neutral"}>{config.enabled ? "Enabled" : "Coming Soon"}</Badge>
              </div>
              <label className="mt-4 flex items-center gap-2 text-sm text-zinc-300">
                <input defaultChecked={config.enabled} name="enabled" type="checkbox" />
                Enable development testing
              </label>
              <AdminGridFields
                fields={[
                  ["durationSeconds", config.durationSeconds],
                  ["rewardPoints", config.rewardPoints],
                  ["rewardEnergyShards", config.rewardEnergyShards],
                  ["cooldownMinSeconds", config.cooldownMinSeconds],
                  ["cooldownMaxSeconds", config.cooldownMaxSeconds],
                  ["dailyLimit", config.dailyLimit],
                ]}
              />
              <Button className="mt-3" type="submit" variant="secondary">Save Video Config</Button>
            </form>
          ))}
        </div>
      </AdminSection>

      <AdminSection icon={CirclePlay} title="Game Management">
        <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
          <div className="space-y-3">
            {managedGames.map((game) => (
              <form action={updateGameAction} className="rounded-md border border-white/10 bg-white/[0.04] p-4" key={game.id || game.slug}>
                <input name="gameId" type="hidden" value={game.id} />
                <input name="gameSlug" type="hidden" value={game.slug} />
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-white">{game.title}</h3>
                    <p className="mt-1 text-xs text-zinc-500">{game.slug}</p>
                  </div>
                  <Badge tone={game.status === GameStatus.ACTIVE ? "cyan" : "neutral"}>
                    {game.status === GameStatus.ACTIVE ? "Playable" : "Coming Soon"}
                  </Badge>
                  <select className="rounded-md bg-black/40 px-2 py-1 text-sm text-white" defaultValue={game.status} name="status">
                    {Object.values(GameStatus).map((status) => <option key={status}>{status}</option>)}
                  </select>
                </div>
                <input className="mt-3 w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={game.title} name="title" placeholder="Game title" />
                <textarea className="mt-3 min-h-20 w-full rounded-md border border-white/10 bg-black/30 p-3 text-sm text-white" defaultValue={game.description} name="description" placeholder="Game description" />
                <AdminGridFields fields={[["energyCost", game.energyCost], ["minLevel", game.minLevel]]} />
                <Button className="mt-3" type="submit" variant="secondary">Update Game</Button>
              </form>
            ))}
          </div>
          <div className="space-y-4">
            <DataTable
              columns={["User", "Game", "Score", "Status"]}
              rows={gameSessions.map((session) => [
                session.user.username,
                session.game.title,
                session.score ?? "Started",
                session.status,
              ])}
            />
            <DataTable
              columns={["User", "Game", "Score", "Started"]}
              rows={suspiciousScores.map((session) => [
                session.user.username,
                session.game.title,
                session.score ?? 0,
                formatDate(session.startedAt),
              ])}
            />
          </div>
        </div>
      </AdminSection>

      <AdminSection icon={ClipboardList} title="Mission Management">
        <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
          <MissionForm />
          <div className="space-y-3">
            {missions.map((mission) => (
              <MissionForm key={mission.id} mission={mission} />
            ))}
          </div>
        </div>
      </AdminSection>

      <AdminSection icon={Gift} title="Campaign Management">
        <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
          <CampaignForm defaults={campaignEntryDefaults} />
          <div className="space-y-3">
            {campaigns.map((campaign) => (
              <div className="rounded-md border border-white/10 bg-white/[0.04] p-4" key={campaign.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Badge tone={campaign.status === CampaignStatus.ACTIVE ? "red" : "neutral"}>{campaign.status}</Badge>
                    <h3 className="mt-2 font-bold text-white">{campaign.title}</h3>
                    <p className="text-sm text-zinc-500">{campaign.prizeTitle}</p>
                  </div>
                  <Metric label="Entries" value={entriesByCampaign.get(campaign.id) ?? 0} />
                </div>
                <CampaignForm campaign={campaign} defaults={campaignEntryDefaults} compact />
                <form action={updateCampaignStatusAction} className="mt-3 flex flex-wrap gap-2">
                  <input name="campaignId" type="hidden" value={campaign.id} />
                  {Object.values(CampaignStatus).map((status) => (
                    <Button key={status} name="status" type="submit" value={status} variant="secondary">{status}</Button>
                  ))}
                </form>
                <form action={selectCampaignWinnerAction} className="mt-3">
                  <input name="campaignId" type="hidden" value={campaign.id} />
                  <Button disabled={campaign.endsAt > now || campaign.status === CampaignStatus.WINNER_SELECTED} type="submit">
                    <Trophy className="size-4" />
                    Select Winner
                  </Button>
                </form>
              </div>
            ))}
          </div>
        </div>
      </AdminSection>

      <AdminSection icon={Trophy} title="Reward Delivery">
        <DataTable
          columns={["Player", "Campaign", "Reward", "Status", "Selected"]}
          rows={winners.map((winner) => [
            winner.user.username,
            winner.campaign.title,
            winner.prizeTitle,
            winner.status,
            formatDate(winner.selectedAt),
          ])}
        />
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {winners.map((winner) => (
            <form action={updateWinnerStatusAction} className="rounded-md border border-white/10 bg-white/[0.04] p-4" key={winner.id}>
              <input name="winnerId" type="hidden" value={winner.id} />
              <h3 className="font-semibold text-white">{winner.user.username} · {winner.prizeTitle}</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {[CampaignWinnerStatus.APPROVED, CampaignWinnerStatus.DELIVERED, CampaignWinnerStatus.CANCELLED].map((status) => (
                  <Button key={status} name="status" type="submit" value={status} variant="secondary">{status}</Button>
                ))}
              </div>
            </form>
          ))}
        </div>
      </AdminSection>

      <AdminSection icon={WalletCards} title="Wallets & Ledger">
        <form action={adjustWalletAction} className="mb-5 rounded-md border border-white/10 bg-white/[0.04] p-4">
          <h3 className="font-bold text-white">Admin Wallet Adjustment</h3>
          <p className="mt-1 text-xs text-zinc-500">
            Requires a reason and writes an ADMIN_ADJUSTMENT ledger entry. XP can only be credited from this form.
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-6">
            <input className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" name="userId" placeholder="User id" />
            <select className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" name="currencyType" defaultValue="BONUS_ENERGY">
              <option value="BONUS_ENERGY">BONUS ENERGY</option>
              <option value="BASE_ENERGY">DAILY ENERGY</option>
              {Object.values(CurrencyType).filter((currency) => currency !== CurrencyType.ENERGY).map((currency) => <option key={currency}>{currency}</option>)}
            </select>
            <select className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" name="direction" defaultValue={LedgerDirection.CREDIT}>
              {Object.values(LedgerDirection).map((direction) => <option key={direction}>{direction}</option>)}
            </select>
            <input className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" inputMode="numeric" name="amount" placeholder="Amount" />
            <input className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white md:col-span-2" name="reason" placeholder="Required reason" />
          </div>
          <Button className="mt-3" type="submit" variant="secondary">Apply Adjustment</Button>
        </form>
        <form action="/admin" className="mb-4 grid gap-3 md:grid-cols-4">
          <input className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={params.userId ?? ""} name="userId" placeholder="User id" />
          <select className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={params.currency ?? ""} name="currency">
            <option value="">Any currency</option>
            {Object.values(CurrencyType).map((currency) => <option key={currency}>{currency}</option>)}
          </select>
          <input className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={params.reason ?? ""} name="reason" placeholder="Reason" />
          <Button type="submit" variant="secondary">
            <ListFilter className="size-4" />
            Filter
          </Button>
        </form>
        <DataTable
          columns={["User", "Currency", "Direction", "Amount", "Reason", "Balance", "Created"]}
          rows={ledgerEntries.map((entry) => [
            entry.user.username,
            entry.currencyType,
            entry.direction,
            entry.amount,
            entry.reason,
            entry.balanceAfter,
            formatDate(entry.createdAt),
          ])}
        />
        <p className="mt-3 text-xs text-zinc-500">CSV export is intentionally left as a later admin utility.</p>
      </AdminSection>

      <AdminSection
        action={
          <form action={runFraudScanAction}>
            <Button type="submit" variant="danger">
              <ShieldAlert className="size-4" />
              Run Scan
            </Button>
          </form>
        }
        icon={Flag}
        title="Fraud / Safety"
      >
        <div className="grid gap-4 xl:grid-cols-[1fr_0.8fr]">
          <div className="space-y-3">
            {fraudFlags.map((flag) => (
              <div className="rounded-md border border-white/10 bg-white/[0.04] p-4" key={flag.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone={flag.resolved ? "neutral" : "red"}>{flag.resolved ? "Resolved" : "Open"}</Badge>
                      <Badge tone={severityTone(flag.severity)}>{flag.severity}</Badge>
                    </div>
                    <h3 className="mt-2 font-bold text-white">{flag.type}</h3>
                    <p className="mt-1 text-sm text-zinc-400">{flag.message}</p>
                    <p className="mt-1 text-xs text-zinc-500">{flag.user.username} · {formatDate(flag.createdAt)}</p>
                  </div>
                  {!flag.resolved ? (
                    <form action={resolveFraudFlagAction}>
                      <input name="flagId" type="hidden" value={flag.id} />
                      <Button type="submit" variant="secondary">Resolve</Button>
                    </form>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          <form action={createFraudFlagAction} className="rounded-md border border-white/10 bg-white/[0.04] p-4">
            <h3 className="font-bold text-white">Manual Review Flag</h3>
            <input className="mt-3 w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" name="userId" placeholder="User id" />
            <input className="mt-3 w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" name="type" placeholder="Flag type" />
            <select className="mt-3 w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" name="severity" defaultValue={FraudSeverity.MEDIUM}>
              {Object.values(FraudSeverity).map((severity) => <option key={severity}>{severity}</option>)}
            </select>
            <textarea className="mt-3 min-h-24 w-full rounded-md border border-white/10 bg-black/30 p-3 text-sm text-white" name="message" placeholder="Review details" />
            <Button className="mt-3" type="submit" variant="secondary">Create Flag</Button>
          </form>
        </div>
      </AdminSection>

      <AdminSection icon={ClipboardList} title="Task System">
        <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
          <TaskForm />
          <div className="space-y-3">
            {tasks.map((task) => <TaskForm key={task.id} task={task} />)}
          </div>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {taskCompletions.map((completion) => (
            <form action={reviewTaskCompletionAction} className="rounded-md border border-white/10 bg-white/[0.04] p-4" key={completion.id}>
              <input name="completionId" type="hidden" value={completion.id} />
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Badge tone={completion.status === "PENDING" ? "gold" : "neutral"}>{completion.status}</Badge>
                  <h3 className="mt-2 font-bold text-white">{completion.task.title}</h3>
                  <p className="text-sm text-zinc-500">{completion.user.username}</p>
                </div>
                <Lock className="size-5 text-red-200" />
              </div>
              <input className="mt-3 w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" name="note" placeholder="Review note" />
              <div className="mt-3 flex gap-2">
                <Button disabled={completion.status !== "PENDING"} name="reviewAction" type="submit" value="APPROVE">Approve</Button>
                <Button disabled={completion.status !== "PENDING"} name="reviewAction" type="submit" value="REJECT" variant="danger">Reject</Button>
              </div>
            </form>
          ))}
        </div>
      </AdminSection>

      <AdminSection icon={AlertTriangle} title="Admin Audit">
        <DataTable
          columns={["Admin", "Action", "Target", "Created"]}
          rows={auditLogs.map((log) => [
            log.actorUser?.username ?? log.actorPhone ?? "System",
            log.action,
            `${log.resourceType ?? "resource"}${log.resourceId ? `:${log.resourceId.slice(0, 8)}` : ""}`,
            formatDate(log.createdAt),
          ])}
        />
        <Link
          className="mt-4 inline-flex min-h-10 items-center justify-center rounded-md border border-white/10 bg-white/[0.07] px-4 py-2 text-sm font-semibold text-zinc-100 transition hover:border-red-400/50 hover:bg-red-500/10 hover:text-white"
          href="/admin/audit-logs"
        >
          Open Audit Logs
        </Link>
      </AdminSection>

      <AdminSection
        action={
          <Link
            className="inline-flex min-h-10 items-center justify-center rounded-md border border-white/10 bg-white/[0.07] px-4 py-2 text-sm font-semibold text-zinc-100 transition hover:border-red-400/50 hover:bg-red-500/10 hover:text-white"
            href="/admin/demo-tools"
          >
            Open Demo Tools
          </Link>
        }
        icon={Settings}
        title="Demo Tools"
      >
        <p className="text-sm leading-6 text-zinc-400">
          Vercel testing utilities live on a dedicated admin-only page and are blocked unless demo env flags are enabled.
        </p>
      </AdminSection>
    </div>
  );
}

function AdminSection({
  action,
  children,
  icon: Icon,
  title,
}: {
  action?: ReactNode;
  children: ReactNode;
  icon: ComponentType<{ className?: string }>;
  title: string;
}) {
  return (
    <Card>
      <SectionHeader
        action={action}
        description="Server-side controls for owner operations and review workflows."
        title={
          <span className="inline-flex items-center gap-2">
            <Icon className="size-5 text-red-200" />
            {title}
          </span>
        }
      />
      {children}
    </Card>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-md bg-black/25 px-3 py-2">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-1 font-semibold text-white">{typeof value === "number" ? formatNumber(value) : value}</p>
    </div>
  );
}

function AdminGridFields({ fields }: { fields: Array<[string, number | null]> }) {
  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      {fields.map(([name, value]) => (
        <label className="text-xs font-semibold text-zinc-500" key={name}>
          {name}
          <input
            className="mt-1 h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none"
            defaultValue={value ?? ""}
            inputMode="numeric"
            name={name}
          />
        </label>
      ))}
    </div>
  );
}

function BooleanConfigForm({
  description,
  enabled,
  label,
  name,
}: {
  description: string;
  enabled: boolean;
  label: string;
  name: keyof typeof economyConfigDefinitions;
}) {
  return (
    <form action={updateEconomyConfigAction} className="rounded-md border border-white/10 bg-white/[0.04] p-4">
      <input name="key" type="hidden" value={name} />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-white">{label}</h3>
          <p className="mt-1 text-xs leading-5 text-zinc-500">{description}</p>
        </div>
        <Badge tone={enabled ? "cyan" : "neutral"}>{enabled ? "Enabled" : "Disabled"}</Badge>
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm text-zinc-300">
        <input defaultChecked={enabled} name="value" type="checkbox" />
        Enabled
      </label>
      <Button className="mt-3" type="submit" variant="secondary">Save</Button>
    </form>
  );
}

function MissionForm({ mission }: { mission?: Awaited<ReturnType<typeof prisma.mission.findMany>>[number] }) {
  return (
    <form action={upsertMissionAction} className="rounded-md border border-white/10 bg-white/[0.04] p-4">
      <input name="missionId" type="hidden" value={mission?.id ?? ""} />
      <h3 className="font-bold text-white">{mission ? "Edit Mission" : "Create Mission"}</h3>
      <input className="mt-3 w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={mission?.title ?? ""} name="title" placeholder="Title" />
      <input className="mt-3 w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={mission?.slug ?? ""} name="slug" placeholder="slug-name" />
      <textarea className="mt-3 min-h-20 w-full rounded-md border border-white/10 bg-black/30 p-3 text-sm text-white" defaultValue={mission?.description ?? ""} name="description" placeholder="Description" />
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <select className="rounded-md bg-black/40 px-2 py-2 text-sm text-white" defaultValue={mission?.type ?? MissionType.DAILY} name="type">
          {Object.values(MissionType).map((type) => <option key={type}>{type}</option>)}
        </select>
        <select className="rounded-md bg-black/40 px-2 py-2 text-sm text-white" defaultValue={mission?.status ?? MissionStatus.ACTIVE} name="status">
          {Object.values(MissionStatus).map((status) => <option key={status}>{status}</option>)}
        </select>
        <input className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={mission?.triggerType ?? ""} name="triggerType" placeholder="Trigger" />
      </div>
      <AdminGridFields
        fields={[
          ["targetValue", mission?.targetValue ?? 1],
          ["rewardPoints", mission?.rewardPoints ?? 0],
          ["rewardCoins", mission?.rewardCoins ?? 0],
          ["rewardXp", mission?.rewardXp ?? 0],
          ["rewardEnergy", mission?.rewardEnergy ?? 0],
          ["rewardEnergyShards", mission?.rewardEnergyShards ?? 0],
          ["dailyCap", mission?.dailyCap ?? null],
          ["weeklyCap", mission?.weeklyCap ?? null],
        ]}
      />
      <Button className="mt-3" type="submit" variant="secondary">Save Mission</Button>
    </form>
  );
}

function CampaignForm({
  campaign,
  compact = false,
  defaults,
}: {
  campaign?: Awaited<ReturnType<typeof prisma.campaign.findMany>>[number];
  compact?: boolean;
  defaults: Record<string, number>;
}) {
  const defaultType = campaign?.type ?? CampaignType.DAILY;

  return (
    <form action={upsertCampaignAction} className={compact ? "mt-4" : "rounded-md border border-white/10 bg-white/[0.04] p-4"}>
      <input name="campaignId" type="hidden" value={campaign?.id ?? ""} />
      {!compact ? <h3 className="font-bold text-white">{campaign ? "Edit Campaign" : "Create Campaign"}</h3> : null}
      <input className="mt-3 w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={campaign?.title ?? ""} name="title" placeholder="Title" />
      <textarea className="mt-3 min-h-20 w-full rounded-md border border-white/10 bg-black/30 p-3 text-sm text-white" defaultValue={campaign?.description ?? ""} name="description" placeholder="Description" />
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <select className="rounded-md bg-black/40 px-2 py-2 text-sm text-white" defaultValue={defaultType} name="type">
          {Object.values(CampaignType).map((type) => <option key={type}>{type}</option>)}
        </select>
        <select className="rounded-md bg-black/40 px-2 py-2 text-sm text-white" defaultValue={campaign?.status ?? CampaignStatus.DRAFT} name="status">
          {Object.values(CampaignStatus).map((status) => <option key={status}>{status}</option>)}
        </select>
        <select className="rounded-md bg-black/40 px-2 py-2 text-sm text-white" defaultValue={campaign?.prizeType ?? PrizeType.VIRTUAL} name="prizeType">
          {Object.values(PrizeType).map((type) => <option key={type}>{type}</option>)}
        </select>
      </div>
      <input className="mt-3 w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={campaign?.prizeTitle ?? ""} name="prizeTitle" placeholder="Reward title" />
      <textarea className="mt-3 min-h-20 w-full rounded-md border border-white/10 bg-black/30 p-3 text-sm text-white" defaultValue={campaign?.prizeDescription ?? ""} name="prizeDescription" placeholder="Reward description" />
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <input className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={campaign ? dateInput(campaign.startsAt) : ""} name="startsAt" type="datetime-local" />
        <input className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={campaign ? dateInput(campaign.endsAt) : ""} name="endsAt" type="datetime-local" />
      </div>
      <AdminGridFields
        fields={[
          ["entryCostPoints", campaign?.entryCostPoints ?? defaults[defaultType]],
          ["maxEntriesPerUser", campaign?.maxEntriesPerUser ?? 3],
        ]}
      />
      <Button className="mt-3" type="submit" variant="secondary">Save Campaign</Button>
    </form>
  );
}

function EnergyPackForm({ pack }: { pack: Awaited<ReturnType<typeof prisma.energyPack.findMany>>[number] }) {
  return (
    <form action={upsertEnergyPackAction} className="rounded-md border border-white/10 bg-white/[0.04] p-4">
      <input name="packId" type="hidden" value={pack.id} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-white">{pack.title}</h3>
          <p className="mt-1 text-xs text-zinc-500">{pack.description}</p>
        </div>
        <Badge tone={pack.enabled ? "cyan" : "neutral"}>{pack.enabled ? "Enabled" : "Coming Soon"}</Badge>
      </div>
      <input className="mt-3 w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={pack.title} name="title" placeholder="Pack title" />
      <textarea className="mt-3 min-h-20 w-full rounded-md border border-white/10 bg-black/30 p-3 text-sm text-white" defaultValue={pack.description} name="description" placeholder="Description" />
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-zinc-500">
          shardAmount
          <input className="mt-1 h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none" defaultValue={pack.shardAmount} inputMode="numeric" name="shardAmount" />
        </label>
        <label className="text-xs font-semibold text-zinc-500">
          pricePlaceholder
          <input className="mt-1 h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none" defaultValue={pack.pricePlaceholder} name="pricePlaceholder" />
        </label>
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm text-zinc-300">
        <input defaultChecked={pack.enabled} name="enabled" type="checkbox" />
        Enable pack for development mock purchases
      </label>
      <Button className="mt-3" type="submit" variant="secondary">Save Pack</Button>
    </form>
  );
}

function TaskForm({ task }: { task?: Awaited<ReturnType<typeof prisma.task.findMany>>[number] }) {
  return (
    <form action={upsertTaskAction} className="rounded-md border border-white/10 bg-white/[0.04] p-4">
      <input name="taskId" type="hidden" value={task?.id ?? ""} />
      <h3 className="font-bold text-white">{task ? "Edit Task" : "Create Task"}</h3>
      <input className="mt-3 w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={task?.title ?? ""} name="title" placeholder="Title" />
      <textarea className="mt-3 min-h-20 w-full rounded-md border border-white/10 bg-black/30 p-3 text-sm text-white" defaultValue={task?.description ?? ""} name="description" placeholder="Description" />
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <select className="rounded-md bg-black/40 px-2 py-2 text-sm text-white" defaultValue={task?.verificationType ?? TaskVerificationType.MANUAL} name="verificationType">
          {Object.values(TaskVerificationType).map((type) => <option key={type}>{type}</option>)}
        </select>
        <select className="rounded-md bg-black/40 px-2 py-2 text-sm text-white" defaultValue={task?.status ?? TaskStatus.ACTIVE} name="status">
          {Object.values(TaskStatus).map((status) => <option key={status}>{status}</option>)}
        </select>
      </div>
      <AdminGridFields fields={[["rewardPoints", task?.rewardPoints ?? 0], ["rewardCoins", task?.rewardCoins ?? 0], ["rewardEnergyShards", task?.rewardEnergyShards ?? 0]]} />
      <Button className="mt-3" type="submit" variant="secondary">Save Task</Button>
    </form>
  );
}

async function sumLedger(input: { currencyType: CurrencyType; direction: LedgerDirection; since: Date }) {
  const aggregate = await prisma.ledgerEntry.aggregate({
    _sum: { amount: true },
    where: {
      createdAt: { gte: input.since },
      currencyType: input.currencyType,
      direction: input.direction,
    },
  });

  return aggregate._sum.amount ?? 0;
}

function buildLedgerWhere(params: { currency?: string; reason?: string; userId?: string }, todayStart: Date) {
  return {
    createdAt: { gte: todayStart },
    currencyType: isCurrencyType(params.currency) ? params.currency : undefined,
    reason: params.reason ? { contains: params.reason, mode: "insensitive" as const } : undefined,
    userId: params.userId || undefined,
  };
}

function buildEconomySummary({
  energySpentToday,
  openFlags,
  pointsCreatedToday,
  pointsSpentToday,
}: {
  energySpentToday: number;
  openFlags: number;
  pointsCreatedToday: number;
  pointsSpentToday: number;
}) {
  const netPoints = pointsCreatedToday - pointsSpentToday;

  if (openFlags > 20) {
    return {
      copy: "Review load is elevated. Keep reward testing conservative until open flags are cleared.",
      detail: `${openFlags} users flagged`,
      label: "Review",
      tone: "red" as const,
    };
  }

  if (netPoints > Math.max(500, pointsSpentToday * 2) && energySpentToday < 20) {
    return {
      copy: "Points creation is outpacing spending with low Energy use. Check mission, task, and reward video activity.",
      detail: `+${formatNumber(netPoints)} net Points`,
      label: "Watch",
      tone: "gold" as const,
    };
  }

  return {
    copy: "Economy activity is within the expected early-platform range for today's activity.",
    detail: `${formatNumber(netPoints)} net Points`,
    label: "Stable",
    tone: "cyan" as const,
  };
}

function buildManagedGames(
  games: Array<{
    description: string;
    energyCost: number;
    id: string;
    minLevel: number;
    slug: string;
    status: GameStatus;
    title: string;
  }>,
) {
  const catalogSlugs = new Set<string>(gameCatalog.map((game) => game.slug));
  const catalogRows = gameCatalog.map((game) => {
    const dbGame = games.find((item) => item.slug === game.slug);
    const availability = resolveGameAvailability(game.slug, dbGame?.status);

    return {
      description: dbGame?.description ?? game.description,
      energyCost: dbGame?.energyCost ?? game.energyCost,
      id: dbGame?.id ?? "",
      minLevel: dbGame?.minLevel ?? game.minLevel,
      slug: game.slug,
      status: availability.status as GameStatus,
      title: dbGame?.title ?? game.title,
    };
  });
  const extraRows = games
    .filter((game) => !catalogSlugs.has(game.slug))
    .map((game) => ({
      ...game,
      status: resolveGameAvailability(game.slug, game.status).status as GameStatus,
    }));

  return [...catalogRows, ...extraRows];
}

function isCurrencyType(value: string | undefined): value is CurrencyType {
  return Boolean(value && Object.values(CurrencyType).includes(value as CurrencyType));
}

function rewardVideoLabel(type: RewardedAdType) {
  if (type === RewardedAdType.AD_15_SEC) {
    return "15-sec mock video";
  }

  if (type === RewardedAdType.AD_30_SEC) {
    return "30-sec mock video";
  }

  return "60-sec mock video";
}

function severityTone(severity: FraudSeverity) {
  if (severity === FraudSeverity.CRITICAL || severity === FraudSeverity.HIGH) {
    return "red";
  }

  if (severity === FraudSeverity.MEDIUM) {
    return "gold";
  }

  return "neutral";
}

function formatNumber(value: number) {
  return value.toLocaleString("en-US");
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
  }).format(date);
}

function dateInput(date: Date) {
  const offset = date.getTimezoneOffset() * 60_000;

  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function startOfToday(now: Date) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}
