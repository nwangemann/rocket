import { expect, test, type Page } from '@playwright/test';

const status = (changes: Record<string, unknown>) => ({
  demo: false,
  configured: true,
  player: 'DemoPlayer',
  lastSync: { receivedAt: new Date().toISOString(), via: 'bookmarklet' },
  revision: 1,
  stale: false,
  pending: false,
  warnings: [],
  importProblem: null,
  ...changes,
});

async function mockStatus(page: Page, body: unknown) {
  await page.route('**/api/status', (route) => route.fulfill({ json: body }));
}

test('demo mode shows the badge and no sync controls', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Demo data')).toBeVisible();
  await expect(page.getByText('DemoPlayer')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sync' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Setup' })).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveCount(0);
});

test('a configured app shows Sync, the last sync time and the setup panel on demand', async ({
  page,
}) => {
  await mockStatus(page, status({}));
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Sync', exact: true })).toBeEnabled();
  await expect(page.getByText('Last synced just now')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'How to sync' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Setup' }).click();
  await expect(page.getByRole('heading', { name: 'How to sync' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Rocket Sync' })).toHaveAttribute(
    'href',
    /^javascript:/,
  );
});

test('before the first sync the setup panel is the page', async ({ page }) => {
  await mockStatus(page, status({ lastSync: null, stale: true }));
  await page.route('**/api/sync/start', (route) =>
    route.fulfill({ status: 409, json: { error: 'stop' } }),
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'How to sync' })).toBeVisible();
});

test('a pending sync shows the banner and disables Sync', async ({ page }) => {
  await mockStatus(page, status({ pending: true }));
  await page.goto('/');
  await expect(page.getByText('Click the Rocket Sync bookmark there.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sync', exact: true })).toBeDisabled();
});

test('a thin sync shows what is wrong with it', async ({ page }) => {
  await mockStatus(page, status({ warnings: ['The history request failed.'] }));
  await page.goto('/');
  await expect(
    page.getByText('The last sync looks incomplete. The history request failed.'),
  ).toBeVisible();
});

test('a stale app prompts one sync on load and shows the pending banner', async ({ page }) => {
  let current = status({ stale: true });
  let started = 0;
  await page.route('**/api/status', (route) => route.fulfill({ json: current }));
  await page.route('**/api/sync/start', (route) => {
    started += 1;
    current = status({ stale: true, pending: true });
    return route.fulfill({ json: { url: 'https://example.invalid/' } });
  });
  await page.goto('/');
  await expect(page.getByText('Click the Rocket Sync bookmark there.')).toBeVisible();
  expect(started).toBe(1);
});

test('without a configured player the page says to create .env', async ({ page }) => {
  await mockStatus(page, status({ configured: false, player: null, lastSync: null, stale: true }));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Set up your player' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sync' })).toHaveCount(0);
});

test('an unreachable server shows a message', async ({ page }) => {
  await page.route('**/api/status', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('Cannot reach the Rocket server');
});
