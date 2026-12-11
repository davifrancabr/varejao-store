import { defineConfig, devices } from '@playwright/test';

const staffEmail = process.env.E2E_STAFF_EMAIL;
const staffPassword = process.env.E2E_STAFF_PASSWORD;

/**
 * Desktop smoke tests run in the browser against the Vite dev server (the
 * Tauri shell is not needed for UI coverage). When `E2E_STAFF_EMAIL` and
 * `E2E_STAFF_PASSWORD` are provided, Playwright also boots the API so the
 * authenticated login flow can be exercised end to end.
 */
const startApi = Boolean(staffEmail && staffPassword);

const webServer = [
  {
    command: 'pnpm dev',
    url: 'http://localhost:1420',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  },
  ...(startApi
    ? [
        {
          command: 'pnpm --filter @varejao-store/api dev',
          url: 'http://localhost:3001/v1/health',
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
          env: {
            NODE_ENV: 'test',
            DATABASE_URL: process.env.DATABASE_URL ?? '',
            BETTER_AUTH_SECRET:
              process.env.BETTER_AUTH_SECRET ?? 'e2e-secret-with-at-least-32-characters-long',
            BETTER_AUTH_URL: 'http://localhost:3001',
            CORS_ORIGINS: 'http://localhost:1420,http://localhost:3000',
            PORT: '3001'
          }
        }
      ]
    : [])
];

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:1420',
    trace: 'on-first-retry'
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer
});
