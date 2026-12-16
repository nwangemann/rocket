import { defineConfig, devices } from '@playwright/test';

// Smoke tests run against the production build, served by `vite preview`.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  ...(process.env.CI ? { workers: 1 } : {}),
  timeout: process.env.CI ? 120_000 : 30_000,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:4190' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Demo mode, with the API on port 3190 (design section 12); the preview proxies /api to it.
  webServer: [
    {
      command: 'ROCKET_DEMO=1 ROCKET_API_PORT=3190 node server/index.ts',
      url: 'http://127.0.0.1:3190/api/status',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'npm run build && ROCKET_API_PORT=3190 npm run preview -- --port 4190 --strictPort',
      url: 'http://localhost:4190',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
