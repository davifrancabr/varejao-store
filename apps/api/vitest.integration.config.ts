import { defineConfig } from 'vitest/config';

/**
 * Integration tests run against a real PostgreSQL 18 database and the real
 * better-auth instance. They are intentionally kept out of the default
 * `pnpm test` run because they need `TEST_DATABASE_URL`.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/integration/**/*.integration.test.ts'],
    globalSetup: ['test/integration/global-setup.ts'],
    fileParallelism: false,
    hookTimeout: 120_000,
    testTimeout: 60_000
  }
});
