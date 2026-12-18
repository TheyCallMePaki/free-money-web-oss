import { AlertTriangle, ListFilter, ShieldAlert } from "lucide-react";
import { Prisma } from "@prisma/client";

import { Badge, Button, Card, PageHeader, SectionHeader } from "@/components/ui";
import { requireAdminWithAudit } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

type AuditLogsPageProps = {
  searchParams?: Promise<{
    action?: string;
    actorPhone?: string;
    from?: string;
    resourceType?: string;
    severity?: string;
    target?: string;
    to?: string;
  }>;
};

export default async function AuditLogsPage({ searchParams }: AuditLogsPageProps) {
  await requireAdminWithAudit("ADMIN_ROUTE_ACCESS", {
    metadata: { path: "/admin/audit-logs" },
    resourceId: "/admin/audit-logs",
    resourceType: "page",
  });

  const params = (await searchParams) ?? {};
  const where = buildAuditWhere(params);
  const now = new Date();
  const since = new Date(now.getTime() - 60 * 60 * 1000);

  const [logs, actionOptions, severityOptions, signalCounts] = await Promise.all([
    prisma.adminAuditLog.findMany({
      include: { actorUser: { select: { username: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
      where,
    }),
    prisma.adminAuditLog.findMany({
      distinct: ["action"],
      orderBy: { action: "asc" },
      select: { action: true },
      take: 100,
    }),
    prisma.adminAuditLog.findMany({
      distinct: ["severity"],
      orderBy: { severity: "asc" },
      select: { severity: true },
      take: 20,
    }),
    getSuspiciousSignals(since),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        description="Admin access, unlimited test usage, wallet changes, and safety operations are recorded here for review."
        title="Admin Audit Logs"
      />

      <Card className="border-cyan-300/20 bg-cyan-300/10 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="cyan">Admin Test Mode</Badge>
          <p className="text-sm font-semibold text-cyan-100">
            Unlimited admin access is active when enabled. Actions are logged.
          </p>
        </div>
      </Card>

      <Card>
        <SectionHeader
          action={<Badge tone={signalCounts.warningCount > 0 ? "gold" : "cyan"}>{signalCounts.warningCount} warnings</Badge>}
          description="Simple labels for unusual admin activity in the last hour."
          title="Suspicious Activity Signals"
        />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <SignalCard label="Fast actions" value={signalCounts.manyActions} warning={signalCounts.manyActions >= 40} />
          <SignalCard label="New IP logins" value={signalCounts.newIpLogins} warning={signalCounts.newIpLogins >= 2} />
          <SignalCard label="Failed logins" value={signalCounts.failedLogins} warning={signalCounts.failedLogins > 0} />
          <SignalCard label="Admin test plays" value={signalCounts.adminTestPlays} warning={signalCounts.adminTestPlays >= 20} />
          <SignalCard label="Wallet changes" value={signalCounts.walletAdjustments} warning={signalCounts.walletAdjustments >= 10} />
        </div>
      </Card>

      <Card>
        <SectionHeader
          action={<ListFilter className="size-5 text-red-200" />}
          description="Filter by action, severity, actor, target, date range, or resource type."
          title="Filters"
        />
        <form className="grid gap-3 md:grid-cols-4 xl:grid-cols-8">
          <select className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={params.action ?? ""} name="action">
            <option value="">Any action</option>
            {actionOptions.map((option) => <option key={option.action}>{option.action}</option>)}
          </select>
          <select className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={params.severity ?? ""} name="severity">
            <option value="">Any severity</option>
            {severityOptions.map((option) => <option key={option.severity}>{option.severity}</option>)}
          </select>
          <input className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={params.actorPhone ?? ""} name="actorPhone" placeholder="Actor phone" />
          <input className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={params.target ?? ""} name="target" placeholder="Target phone/user" />
          <input className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={params.resourceType ?? ""} name="resourceType" placeholder="Resource type" />
          <input className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={params.from ?? ""} name="from" type="date" />
          <input className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white" defaultValue={params.to ?? ""} name="to" type="date" />
          <Button type="submit" variant="secondary">
            <ListFilter className="size-4" />
            Filter
          </Button>
        </form>
      </Card>

      <Card>
        <SectionHeader
          action={<Badge tone="neutral">{logs.length} shown</Badge>}
          description="Newest 100 matching records."
          title="Audit Events"
        />
        <div className="overflow-x-auto rounded-lg border border-white/10 bg-black/20">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-white/[0.05] text-left text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                {["Time", "Actor", "Action", "Target", "Severity", "IP", "User Agent", "Details"].map((column) => (
                  <th className="px-4 py-3 font-semibold" key={column}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {logs.map((log) => (
                <tr className="bg-zinc-950/35 align-top transition hover:bg-white/[0.045]" key={log.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-zinc-300">{formatDate(log.createdAt)}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-semibold text-white">
                    {log.actorUser?.username ?? log.actorPhone ?? "System"}
                    {log.actorPhone ? <span className="block text-xs font-normal text-zinc-500">{log.actorPhone}</span> : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                    <div className="flex flex-wrap gap-2">
                      {warningForLog(log.action) ? <AlertTriangle className="size-4 text-amber-200" /> : null}
                      <span>{log.action}</span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                    {log.targetPhone ?? log.targetUserId ?? log.resourceId ?? "None"}
                    <span className="block text-xs text-zinc-500">{log.resourceType ?? "No resource"}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <Badge tone={severityTone(log.severity)}>{log.severity}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-zinc-300">{log.ipAddress ?? "None"}</td>
                  <td className="max-w-56 truncate px-4 py-3 text-zinc-300" title={log.userAgent ?? undefined}>
                    {summarizeUserAgent(log.userAgent)}
                  </td>
                  <td className="min-w-72 px-4 py-3 text-zinc-300">
                    <details>
                      <summary className="cursor-pointer text-red-100">View details</summary>
                      <pre className="mt-2 max-h-72 overflow-auto rounded-md bg-black/40 p-3 text-xs text-zinc-300">
                        {formatDetails(log)}
                      </pre>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function buildAuditWhere(params: Awaited<NonNullable<AuditLogsPageProps["searchParams"]>>) {
  const where: Prisma.AdminAuditLogWhereInput = {};

  if (params.action) {
    where.action = params.action;
  }

  if (params.severity) {
    where.severity = params.severity;
  }

  if (params.actorPhone) {
    where.actorPhone = { contains: params.actorPhone };
  }

  if (params.resourceType) {
    where.resourceType = { contains: params.resourceType, mode: "insensitive" };
  }

  if (params.target) {
    where.OR = [
      { targetPhone: { contains: params.target } },
      { targetUserId: { contains: params.target } },
      { resourceId: { contains: params.target } },
    ];
  }

  const from = parseDate(params.from);
  const to = parseDate(params.to);

  if (from || to) {
    where.createdAt = {
      gte: from ?? undefined,
      lt: to ? new Date(to.getTime() + 24 * 60 * 60 * 1000) : undefined,
    };
  }

  return where;
}

async function getSuspiciousSignals(since: Date) {
  const [manyActions, failedLogins, adminTestPlays, walletAdjustments, loginIps] = await Promise.all([
    prisma.adminAuditLog.count({ where: { createdAt: { gte: since } } }),
    prisma.adminAuditLog.count({ where: { action: "ADMIN_LOGIN_FAILED", createdAt: { gte: since } } }),
    prisma.adminAuditLog.count({ where: { action: "ADMIN_UNLIMITED_GAME_PLAY", createdAt: { gte: since } } }),
    prisma.adminAuditLog.count({
      where: {
        action: { in: ["ADMIN_WALLET_ADJUSTMENT", "ADMIN_GIVE_ENERGY", "ADMIN_GIVE_BONUS_ENERGY", "ADMIN_GIVE_POINTS", "ADMIN_GIVE_COINS", "ADMIN_GIVE_XP"] },
        createdAt: { gte: since },
      },
    }),
    prisma.adminAuditLog.groupBy({
      by: ["ipAddress"],
      where: { action: "ADMIN_LOGIN_SUCCESS", createdAt: { gte: since }, ipAddress: { not: null } },
    }),
  ]);
  const newIpLogins = loginIps.length;
  const warningCount = [
    manyActions >= 40,
    newIpLogins >= 2,
    failedLogins > 0,
    adminTestPlays >= 20,
    walletAdjustments >= 10,
  ].filter(Boolean).length;

  return { adminTestPlays, failedLogins, manyActions, newIpLogins, walletAdjustments, warningCount };
}

function SignalCard({ label, value, warning }: { label: string; value: number; warning: boolean }) {
  return (
    <div className="rounded-md border border-white/10 bg-white/[0.04] p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">{label}</p>
        {warning ? <ShieldAlert className="size-4 text-amber-200" /> : null}
      </div>
      <p className="mt-2 text-2xl font-black text-white">{value.toLocaleString("en-US")}</p>
      {warning ? <Badge className="mt-2" tone="gold">Review</Badge> : null}
    </div>
  );
}

function severityTone(severity: string) {
  if (severity === "CRITICAL" || severity === "WARNING") {
    return "gold" as const;
  }

  return "neutral" as const;
}

function warningForLog(action: string) {
  return action === "ADMIN_LOGIN_FAILED" || action === "ADMIN_ACCESS_DENIED" || action.includes("WALLET");
}

function summarizeUserAgent(userAgent: string | null) {
  if (!userAgent) {
    return "None";
  }

  return userAgent.replace(/\s+/g, " ").slice(0, 80);
}

function formatDetails(log: {
  afterJson: Prisma.JsonValue | null;
  beforeJson: Prisma.JsonValue | null;
  metadata: Prisma.JsonValue | null;
  requestId: string | null;
  resourceId: string | null;
  resourceType: string | null;
  sessionId: string | null;
}) {
  return JSON.stringify(
    {
      afterJson: log.afterJson,
      beforeJson: log.beforeJson,
      metadata: log.metadata,
      requestId: log.requestId,
      resourceId: log.resourceId,
      resourceType: log.resourceType,
      sessionId: log.sessionId,
    },
    null,
    2,
  );
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function parseDate(value: string | undefined) {
  if (!value) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return Number.isNaN(date.getTime()) ? null : date;
}
