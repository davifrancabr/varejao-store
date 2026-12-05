import { sessionUserSchema } from "@varejao-store/contracts/auth";
import type { FastifyPluginAsync } from "fastify";

import { requireSession } from "../lib/auth-guards.js";

export const storeRoutes: FastifyPluginAsync = async (app) => {
  app.get("/v1/store/me", async (request) => {
    const session = await requireSession(app.auth, request);

    return {
      user: sessionUserSchema.parse({
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
      }),
    };
  });
};
