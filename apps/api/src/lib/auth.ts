import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { admin as adminPlugin, bearer } from "better-auth/plugins";
import { betterAuth } from "better-auth";
import { ac, roles } from "@varejao-store/contracts/auth";
import type { Database } from "@varejao-store/db";
import * as schema from "@varejao-store/db/schema";
import { v7 as uuidv7 } from "uuid";

import type { Env } from "../env.js";

type AuthEnv = Pick<Env, "BETTER_AUTH_SECRET" | "BETTER_AUTH_URL" | "CORS_ORIGINS">;

export function createAuth({ db, env }: { db: Database; env: AuthEnv }) {
  return betterAuth({
    appName: "Varejao Store",
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    basePath: "/v1/auth",
    trustedOrigins: env.CORS_ORIGINS,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema,
      usePlural: true,
    }),
    emailAndPassword: {
      enabled: true,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    advanced: {
      database: {
        generateId: () => uuidv7(),
        joins: false,
      },
    },
    plugins: [
      adminPlugin({
        ac,
        roles,
        defaultRole: "customer",
        adminRoles: ["admin"],
      }),
      bearer(),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
