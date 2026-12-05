import { sql } from "drizzle-orm";
import { timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * UUID v7 is time-ordered, which keeps B-tree indexes healthy. PostgreSQL 18+
 * provides the native `uuidv7()` function.
 */
export const uuidPrimaryKey = () =>
  uuid("id")
    .primaryKey()
    .default(sql`uuidv7()`);

export const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};
