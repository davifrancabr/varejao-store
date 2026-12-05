import { describe, expect, it } from "vitest";

import { loadEnv } from "../src/env.js";

const validEnv = {
  DATABASE_URL: "postgres://user:pass@localhost:5432/db",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3001",
};

describe("loadEnv", () => {
  it("parses and normalizes values", () => {
    const env = loadEnv({
      ...validEnv,
      CORS_ORIGINS: "http://localhost:3000, https://admin.example.com ",
    });

    expect(env.NODE_ENV).toBe("development");
    expect(env.PORT).toBe(3001);
    expect(env.CORS_ORIGINS).toEqual(["http://localhost:3000", "https://admin.example.com"]);
  });

  it("fails fast when a secret is missing", () => {
    expect(() =>
      loadEnv({
        DATABASE_URL: validEnv.DATABASE_URL,
        BETTER_AUTH_URL: validEnv.BETTER_AUTH_URL,
      }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("rejects short secrets", () => {
    expect(() =>
      loadEnv({
        ...validEnv,
        BETTER_AUTH_SECRET: "short",
      }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });
});
