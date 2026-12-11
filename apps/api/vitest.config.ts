import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // Integration tests need a real PostgreSQL database and are run separately
    // through vitest.integration.config.ts / `pnpm test:integration`.
    exclude: ['test/integration/**']
  }
});
