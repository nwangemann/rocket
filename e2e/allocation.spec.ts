import { expect, test, type Page } from '@playwright/test';

/** Serves the dashboard without the session report; `only` keeps one ranked playlist's current matches. */
async function routeDashboard(page: Page, only?: number) {
  await page.route('**/api/dashboard*', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as {
      overview: { playlists: { playlistId: number; matchesPlayed: number | null }[] };
    };
    const playlists = body.overview.playlists.map((p) =>
      only === undefined || p.playlistId === only ? p : { ...p, matchesPlayed: 0 },
    );
    await route.fulfill({
      response,
      json: { ...body, overview: { ...body.overview, playlists }, report: null },
    });
  });
}

test('where the time goes shows each ranked playlist for the current season and a past one', async ({
  page,
}) => {
  await routeDashboard(page);
  await page.goto('/');

  const panel = page.getByRole('region', { name: 'Where the time goes' });
  await expect(panel).toBeVisible();
  const season = panel.getByRole('combobox', { name: 'Season' });
  await expect(season.locator('option:checked')).toHaveText(/\(current\)$/);
  const table = panel.getByRole('table');
  await expect(table.getByRole('rowheader')).toHaveCount(3);
  await expect(table.getByRole('columnheader', { name: /^Share of \d+ matches$/ })).toBeVisible();
  const current = await table.locator('caption').textContent();

  await season.selectOption({ index: 1 });
  await expect(table.locator('caption')).not.toHaveText(current ?? '');
  await expect(table.getByRole('rowheader')).toHaveCount(3);
});

test('with one ranked playlist played the panel says it in one line', async ({ page }) => {
  await routeDashboard(page, 13);
  await page.goto('/');

  const panel = page.getByRole('region', { name: 'Where the time goes' });
  await expect(
    panel.getByText(/^All \d+ matches in Season \d+ were Ranked Standard 3v3/),
  ).toBeVisible();
  await expect(panel.getByRole('table')).toHaveCount(0);
});
