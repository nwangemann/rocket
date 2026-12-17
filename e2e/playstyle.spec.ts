import { expect, test, type Page } from '@playwright/test';

/**
 * Serves the dashboard without the session report and with `days` made-up clean intervals ending
 * on the latest sync date: goals 1 a match and +9 a match on even days, none and −2 on odd ones;
 * assists 1 a match throughout, so they have no split.
 */
async function routeClean(page: Page, days: number) {
  await page.route('**/api/dashboard*', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { lifetime: { localDate: string }[] };
    const last = body.lifetime.at(-1)?.localDate ?? '2026-12-15';
    const clean = Array.from({ length: days }, (_, i) => {
      const date = new Date(`${last}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() - (days - 1 - i) * 2);
      const high = i % 2 === 0;
      return {
        date: date.toISOString().slice(0, 10),
        playlistId: 13,
        matches: high ? 2 : 4,
        change: high ? 18 : -8,
        counts: {
          goals: high ? 2 : 0,
          assists: high ? 2 : 4,
          saves: high ? 2 : 6,
          shots: 6,
          mvps: 1,
        },
      };
    });
    await route.fulfill({ response, json: { ...body, report: null, clean } });
  });
}

test('with too few clean days the playstyle panel says how many there are', async ({ page }) => {
  await routeClean(page, 6);
  await page.goto('/');
  const panel = page.getByRole('region', { name: 'Playstyle' });
  await expect(panel).toContainText(
    'Needs 20 days on which only one playlist was played (6 so far).',
  );
  await expect(panel.getByRole('table')).toHaveCount(0);
});

test('the playstyle panel draws the radar and the table', async ({ page }) => {
  await routeClean(page, 30);
  await page.goto('/');
  const panel = page.getByRole('region', { name: 'Playstyle' });
  await expect(
    panel.getByRole('img', { name: 'Radar of the last 30 days against the long run' }),
  ).toBeVisible();
  const table = panel.getByRole('table');
  await expect(table.getByRole('rowheader')).toHaveText([
    'Goals',
    'Assists',
    'Saves',
    'Shots',
    'MVPs',
    'Shooting %',
  ]);
  const goals = table.getByRole('row', { name: /^Goals/ });
  await expect(goals.getByLabel(/^Rating change per match \+9\.0 above the median/)).toBeVisible();
  await expect(table.getByRole('row', { name: /^Assists/ })).toContainText('—');
  const trends = panel.getByRole('list');
  await expect(trends.getByRole('img')).toHaveCount(6);
  await expect(trends.getByRole('img', { name: /^Goals, 30-day rate: / })).toBeVisible();
});
