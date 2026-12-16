import { defineConfig, devices } from '@playwright/test';

// Smoke tests run against the production build, served by Rocket itself in demo mode.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  ...(process.env.CI ? { workers: 1 } : {}),
  timeout: process.env.CI ? 120_000 : 30_000,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://127.0.0.1:4190' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Always a fresh build, and never a server left running: it would hold an older page in memory.
  webServer: {
    command: 'npm run build && ROCKET_OPEN=0 ROCKET_API_PORT=4190 npm run demo',
    url: 'http://127.0.0.1:4190',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
