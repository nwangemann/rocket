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

test('the setup panel lists past syncs and marks a gap', async ({ page }) => {
  await mockStatus(page, status({}));
  const record = {
    id: 2,
    receivedAt: '2026-12-16T12:00:00.000Z',
    localDate: '2026-12-16',
    via: 'file',
    playlists: 4,
    rated: 4,
    historyPoints: 120,
    seasons: 1,
    hasLifetime: true,
    failed: ['history'],
    warnings: ['The history request failed.'],
    gapDays: 3,
  };
  const first = { ...record, id: 1, via: 'bookmarklet', failed: [], warnings: [], gapDays: null };
  await page.route('**/api/syncs', (route) => route.fulfill({ json: [record, first] }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Setup' }).click();
  const rows = page.getByRole('region', { name: 'Past syncs' }).getByRole('row');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(1)).toContainText('3 days');
  await expect(rows.nth(1)).toContainText('The history request failed.');
  await expect(rows.nth(2)).toContainText('Complete');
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

test('a sync warning can be dismissed and stays hidden until the next sync', async ({ page }) => {
  let current = status({ warnings: ['The history request failed.'] });
  await page.route('**/api/status', (route) => route.fulfill({ json: current }));
  await page.goto('/');
  const message = page.getByText('The last sync looks incomplete.');
  await expect(message).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss this message' }).click();
  await expect(message).toHaveCount(0);
  await expect(page.locator('main')).toBeFocused();
  await page.reload();
  await expect(page.getByText('Last synced just now')).toBeVisible();
  await expect(message).toHaveCount(0);
  current = status({ warnings: ['The history request failed.'], revision: 2 });
  await page.reload();
  await expect(message).toBeVisible();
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

test('the background lights switch stops the animation and is remembered', async ({ page }) => {
  await page.goto('/');
  const light = page.locator('.arena-light');
  const toggle = page.getByRole('button', { name: 'Background lights' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(light).toHaveCSS('animation-name', 'arena-sweep');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(light).toHaveCSS('animation-name', 'none');
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(light).toHaveCSS('animation-name', 'none');
});

test('the background lights stay still with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.arena-light')).toHaveCSS('animation-name', 'none');
});
