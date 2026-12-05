import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema/index.js";

export function createDatabase(connectionString: string) {
  const client = postgres(connectionString, {
    max: 10,
    onnotice: () => undefined,
  });

  const db = drizzle(client, { schema });

  return {
    db,
    client,
    close: async () => {
      await client.end({ timeout: 5 });
    },
  };
}

export type Database = ReturnType<typeof createDatabase>["db"];

export * from "./schema/index.js";
