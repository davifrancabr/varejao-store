import { fromNodeHeaders } from "better-auth/node";
import type { FastifyPluginAsync } from "fastify";

import type { Env } from "../env.js";

export const authRoutes: FastifyPluginAsync<{ env: Env }> = async (app, { env }) => {
  app.route({
    method: ["GET", "POST"],
    url: "/v1/auth/*",
    handler: async (request, reply) => {
      const url = new URL(request.url, env.BETTER_AUTH_URL);
      const headers = fromNodeHeaders(request.headers);
      const init: RequestInit = {
        method: request.method,
        headers,
      };

      if (request.body !== undefined && request.body !== null && request.method !== "GET") {
        init.body = JSON.stringify(request.body);
      }

      const response = await app.auth.handler(new Request(url, init));

      reply.status(response.status);

      response.headers.forEach((value, key) => {
        if (key.toLowerCase() !== "set-cookie") {
          reply.header(key, value);
        }
      });

      const cookies = response.headers.getSetCookie?.() ?? [];
      if (cookies.length > 0) {
        reply.raw.setHeader("set-cookie", cookies);
      }

      if (response.body === null) {
        return reply.send();
      }

      return reply.send(await response.text());
    },
  });
};
