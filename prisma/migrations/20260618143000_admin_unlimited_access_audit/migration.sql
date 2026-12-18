-- Admin unlimited access audit trail expansion.
-- Preserve existing AdminAuditLog rows by renaming legacy admin/target fields.

ALTER TABLE "AdminAuditLog"
DROP CONSTRAINT IF EXISTS "AdminAuditLog_adminUserId_fkey";

DROP INDEX IF EXISTS "AdminAuditLog_adminUserId_createdAt_idx";
DROP INDEX IF EXISTS "AdminAuditLog_targetType_targetId_idx";

ALTER TABLE "AdminAuditLog"
RENAME COLUMN "adminUserId" TO "actorUserId";

ALTER TABLE "AdminAuditLog"
RENAME COLUMN "targetType" TO "resourceType";

ALTER TABLE "AdminAuditLog"
RENAME COLUMN "targetId" TO "resourceId";

ALTER TABLE "AdminAuditLog"
ADD COLUMN "actorPhone" TEXT,
ADD COLUMN "actorRole" TEXT,
ADD COLUMN "targetUserId" TEXT,
ADD COLUMN "targetPhone" TEXT,
ADD COLUMN "beforeJson" JSONB,
ADD COLUMN "afterJson" JSONB,
ADD COLUMN "ipAddress" TEXT,
ADD COLUMN "userAgent" TEXT,
ADD COLUMN "sessionId" TEXT,
ADD COLUMN "requestId" TEXT,
ADD COLUMN "severity" TEXT NOT NULL DEFAULT 'INFO';

ALTER TABLE "AdminAuditLog"
ALTER COLUMN "actorUserId" DROP NOT NULL,
ALTER COLUMN "resourceType" DROP NOT NULL;

CREATE INDEX "AdminAuditLog_actorUserId_idx" ON "AdminAuditLog"("actorUserId");
CREATE INDEX "AdminAuditLog_action_idx" ON "AdminAuditLog"("action");
CREATE INDEX "AdminAuditLog_targetUserId_idx" ON "AdminAuditLog"("targetUserId");
CREATE INDEX "AdminAuditLog_createdAt_idx" ON "AdminAuditLog"("createdAt");
CREATE INDEX "AdminAuditLog_severity_idx" ON "AdminAuditLog"("severity");

ALTER TABLE "AdminAuditLog"
ADD CONSTRAINT "AdminAuditLog_actorUserId_fkey"
FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
