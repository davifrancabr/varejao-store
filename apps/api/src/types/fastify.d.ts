import type { Database } from "@varejao-store/db";

import type { Auth } from "../lib/auth.js";

declare module "fastify" {
  interface FastifyInstance {
    auth: Auth;
    db: Database;
  }
}
