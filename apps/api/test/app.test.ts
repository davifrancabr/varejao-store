import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildApp } from "../src/app.js";
import type { Env } from "../src/env.js";

const env: Env = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: 0,
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgres://varejao:varejao@localhost:5432/varejao",
  BETTER_AUTH_SECRET: "c0f6d8a1b2e3f4a5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1",
  BETTER_AUTH_URL: "http://localhost:3001",
  CORS_ORIGINS: ["http://localhost:3000"],
};

describe("api app", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    app = await buildApp(env);
  });

  afterAll(async () => {
    await app.close();
  });

  it("responds to the health check", async () => {
    const response = await app.inject({ method: "GET", url: "/v1/health" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      status: "ok",
      service: "varejao-store-api",
    });
  });

  it("returns RFC 9457 problem details for unknown routes", async () => {
    const response = await app.inject({ method: "GET", url: "/v1/unknown" });

    expect(response.statusCode).toBe(404);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(response.json()).toMatchObject({
      status: 404,
      code: "NOT_FOUND",
      title: "Not Found",
    });
    expect(response.json().traceId).toBeTruthy();
  });

  it("mounts the better-auth handler", async () => {
    const response = await app.inject({ method: "GET", url: "/v1/auth/get-session" });

    expect(response.statusCode).toBe(200);
    expect(response.body).toBe("null");
  });

  it("rejects store routes without a session", async () => {
    const response = await app.inject({ method: "GET", url: "/v1/store/me" });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      status: 401,
      code: "UNAUTHENTICATED",
    });
  });

  it("rejects admin routes without a session", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/v1/admin/reports/overview",
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      status: 401,
      code: "UNAUTHENTICATED",
    });
  });
});
