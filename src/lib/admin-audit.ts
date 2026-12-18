import { headers } from "next/headers";
import { Prisma, type UserRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";

type AuditDb = typeof prisma | Prisma.TransactionClient;
type AuditSeverity = "INFO" | "WARNING" | "CRITICAL";

export type AdminAuditInput = {
  actorUserId?: string | null;
  actorPhone?: string | null;
  actorRole?: UserRole | string | null;
  action: string;
  resourceType?: string | null;
  resourceId?: string | null;
  targetUserId?: string | null;
  targetPhone?: string | null;
  beforeJson?: unknown;
  afterJson?: unknown;
  metadata?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
  sessionId?: string | null;
  requestId?: string | null;
  severity?: AuditSeverity | string;
  tx?: AuditDb;
};

export async function logAdminAction(input: AdminAuditInput) {
  try {
    const requestSignals = await getRequestSignals();
    const db = input.tx ?? prisma;

    await db.adminAuditLog.create({
      data: {
        action: input.action,
        actorPhone: input.actorPhone ?? null,
        actorRole: input.actorRole ? String(input.actorRole) : null,
        actorUserId: input.actorUserId ?? null,
        afterJson: toJsonInput(input.afterJson),
        beforeJson: toJsonInput(input.beforeJson),
        ipAddress: input.ipAddress ?? requestSignals.ipAddress,
        metadata: toJsonInput(input.metadata),
        requestId: input.requestId ?? requestSignals.requestId,
        resourceId: input.resourceId ?? null,
        resourceType: input.resourceType ?? null,
        sessionId: input.sessionId ?? null,
        severity: input.severity ?? "INFO",
        targetPhone: input.targetPhone ?? null,
        targetUserId: input.targetUserId ?? null,
        userAgent: input.userAgent ?? requestSignals.userAgent,
      },
    });
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      const message = error instanceof Error ? error.message : "Unknown audit insert error.";
      console.warn(`[admin-audit] ${input.action} was not logged: ${message}`);
    }
  }
}

export function toAuditJson(value: unknown): Prisma.InputJsonValue | undefined {
  return toJsonInput(value);
}

async function getRequestSignals() {
  try {
    const requestHeaders = await headers();
    const forwardedFor = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();

    return {
      ipAddress: forwardedFor || requestHeaders.get("x-real-ip"),
      requestId: requestHeaders.get("x-request-id") ?? requestHeaders.get("x-vercel-id"),
      userAgent: requestHeaders.get("user-agent"),
    };
  } catch {
    return {
      ipAddress: null,
      requestId: null,
      userAgent: null,
    };
  }
}

function toJsonInput(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return undefined;
  }

  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
