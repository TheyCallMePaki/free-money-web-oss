import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";

export function canAccessAdmin(user: { role: UserRole } | null | undefined) {
  return user?.role === UserRole.ADMIN;
}

export async function requireAdminWithAudit(
  actionName: string,
  options: {
    logSuccess?: boolean;
    metadata?: unknown;
    resourceId?: string | null;
    resourceType?: string | null;
  } = {},
) {
  const [{ logAdminAction }, { getCurrentAuthContext }] = await Promise.all([
    import("@/lib/admin-audit"),
    import("@/lib/auth"),
  ]);
  const context = await getCurrentAuthContext();
  const user = context?.user ?? null;

  if (!user || user.role !== UserRole.ADMIN) {
    await logAdminAction({
      action: "ADMIN_ACCESS_DENIED",
      actorPhone: user?.phone,
      actorRole: user?.role,
      actorUserId: user?.id,
      metadata: {
        attemptedAction: actionName,
        ...objectMetadata(options.metadata),
      },
      resourceId: options.resourceId,
      resourceType: options.resourceType,
      sessionId: context?.sessionId,
      severity: "WARNING",
    });

    redirect("/admin?message=Admin%20access%20required.");
  }

  if (options.logSuccess ?? true) {
    await logAdminAction({
      action: actionName,
      actorPhone: user.phone,
      actorRole: user.role,
      actorUserId: user.id,
      metadata: options.metadata,
      resourceId: options.resourceId,
      resourceType: options.resourceType,
      sessionId: context?.sessionId,
      severity: "INFO",
    });
  }

  return user;
}

function objectMetadata(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
