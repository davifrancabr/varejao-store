import { index, jsonb, pgTable, text } from "drizzle-orm/pg-core";

import { timestamps, uuidPrimaryKey } from "./columns.js";

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuidPrimaryKey(),
    actorType: text("actor_type").notNull(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    diff: jsonb("diff").$type<Record<string, unknown>>(),
    ipAddress: text("ip_address"),
    createdAt: timestamps.createdAt,
  },
  (table) => [
    index("audit_logs_entity_idx").on(table.entityType, table.entityId),
    index("audit_logs_actor_idx").on(table.actorId),
    index("audit_logs_created_at_idx").on(table.createdAt),
  ],
);
