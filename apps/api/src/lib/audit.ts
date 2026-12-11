import type { Database } from '@varejao-store/db';
import { auditLogs } from '@varejao-store/db';

type AuditInput = {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  diff?: unknown;
  ipAddress?: string | null;
};

export async function recordAudit(db: Database, input: AuditInput) {
  await db.insert(auditLogs).values({
    actorType: 'staff',
    actorId: input.actorId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    diff: (input.diff ?? null) as Record<string, unknown> | null,
    ipAddress: input.ipAddress ?? null
  });
}
