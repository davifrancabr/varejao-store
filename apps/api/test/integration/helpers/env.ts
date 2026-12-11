import type { Env } from '../../../src/env';

/**
 * Integration tests are destructive (they truncate tables), so they must run
 * against an explicit throwaway database instead of silently falling back to
 * the development `DATABASE_URL`.
 */
export function requireTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;

  if (!url) {
    throw new Error(
      'TEST_DATABASE_URL is required for integration tests. Point it at a throwaway PostgreSQL 18 database.'
    );
  }

  return url;
}

export function createTestEnv(): Env {
  return {
    NODE_ENV: 'test',
    HOST: '127.0.0.1',
    PORT: 0,
    LOG_LEVEL: 'silent',
    DATABASE_URL: requireTestDatabaseUrl(),
    BETTER_AUTH_SECRET:
      process.env.BETTER_AUTH_SECRET ?? 'integration-test-secret-with-at-least-32-characters',
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL ?? 'http://localhost:3001',
    CORS_ORIGINS: ['http://localhost:3000', 'http://localhost:1420']
  };
}
