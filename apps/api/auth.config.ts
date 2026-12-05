import { createDatabase } from "@varejao-store/db";
import { config as loadDotenv } from "dotenv";

import { createAuth } from "./src/lib/auth.js";

loadDotenv({ path: [".env", "../../.env"], quiet: true });

const databaseUrl = process.env.DATABASE_URL ?? "postgres://varejao:varejao@localhost:5432/varejao";

const database = createDatabase(databaseUrl);

/**
 * Configuration used only by the Better Auth CLI (`auth generate`,
 * `auth create-admin`). The runtime instance lives in `src/lib/auth.ts` and is
 * built with validated environment variables in `src/app.ts`.
 */
export const auth = createAuth({
  db: database.db,
  env: {
    BETTER_AUTH_SECRET:
      process.env.BETTER_AUTH_SECRET ?? "cli-only-secret-with-at-least-32-characters",
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL ?? "http://localhost:3001",
    CORS_ORIGINS: (process.env.CORS_ORIGINS ?? "http://localhost:3000")
      .split(",")
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
  },
});
