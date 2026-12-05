import type { FastifyPluginAsync } from "fastify";

import { requirePermission } from "../lib/auth-guards.js";

export const adminRoutes: FastifyPluginAsync = async (app) => {
  app.get("/v1/admin/reports/overview", async (request) => {
    const session = await requirePermission(app.auth, request, { report: ["read"] });

    return {
      generatedAt: new Date().toISOString(),
      requestedBy: {
        id: session.user.id,
        role: session.user.role,
      },
    };
  });
};
