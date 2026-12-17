import { expect, test, type Page } from '@playwright/test';

// The sync list is hidden in demo mode, so the real status comes back marked as not demo.
async function showSyncList(page: Page) {
  await page.route('**/api/status', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as Record<string, unknown>;
    await route.fulfill({ response, json: { ...body, demo: false, stale: false, pending: false } });
  });
}

test('the session report closes, stays closed after a reload and reopens from the sync list', async ({
  page,
}) => {
  await showSyncList(page);
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.goto('/');

  const card = page.locator('.report-card');
  await expect(card).toBeVisible();
  await expect(card.getByRole('heading', { name: 'Since the sync before' })).toBeVisible();
  await expect(card.locator('.report-playlists li').first()).toBeVisible();

  await card.getByRole('button', { name: 'Close the session report' }).click();
  await expect(card).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('rocket.report.dismissed'))).not.toBeNull();

  await page.reload();
  await expect(page.locator('.ticker')).toBeVisible();
  await expect(card).toHaveCount(0);

  // Reopen the latest report from its row: focus goes to the card, Escape closes it and gives it back.
  await page.getByRole('button', { name: 'Setup' }).click();
  const reportButtons = page.getByRole('button', { name: /^Report for the sync of / });
  await expect(reportButtons.first()).toBeVisible();
  const latest = reportButtons.first();
  await latest.click();
  await expect(card).toBeVisible();
  await expect(card.getByRole('heading', { name: 'Since the sync before' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await expect(latest).toBeFocused();

  // With the keyboard: Enter on a button opens it, Tab reaches Close, Enter closes.
  await latest.press('Enter');
  await expect(card).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(card.getByRole('button', { name: 'Close the session report' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(card).toHaveCount(0);
  await expect(latest).toBeFocused();

  // A sync with no report (the first one, or one where nothing came back) says so.
  await page.route('**/api/report?*', (route) => route.fulfill({ json: null }));
  await reportButtons.last().click();
  await expect(card.getByText('No report for this sync')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
});
