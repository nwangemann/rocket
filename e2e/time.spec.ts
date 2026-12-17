import { expect, test, type Page } from '@playwright/test';

/** Serves the dashboard without the session report, keeping only the last `keep` points of each series when given. */
async function routeDashboard(page: Page, keep?: number) {
  await page.route('**/api/dashboard*', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { series: { points: unknown[] }[] };
    const series =
      keep === undefined
        ? body.series
        : body.series.map((s) => ({ ...s, points: s.points.slice(-keep) }));
    await route.fulfill({ response, json: { ...body, series, report: null } });
  });
}

test('time at rating is on, follows the range, hides when unchecked and survives a playlist change', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await routeDashboard(page);
  await page.goto('/');

  const toggle = page.getByRole('checkbox', { name: /Time at rating/ });
  await expect(toggle).toBeChecked();
  const share = page.locator('.tier-share-text');
  await expect(share).toContainText('Time in tier over the days shown');

  await page.getByRole('button', { name: '1M', exact: true }).click();
  await expect(share).toBeVisible();
  const month = await share.textContent();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(share).not.toHaveText(month ?? '');

  await toggle.uncheck();
  await expect(share).toHaveCount(0);
  await page.getByRole('tab', { name: '1v1' }).click();
  await expect(page.getByRole('figure', { name: /1v1 rating chart/ })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Time at rating/ })).not.toBeChecked();
  await expect(share).toHaveCount(0);

  await page.getByRole('checkbox', { name: /Time at rating/ }).check();
  await expect(share).toContainText('Time in tier over the days shown');
  expect(errors).toEqual([]);
});

test('with under 14 days shown the toggle says so and no tier share is drawn', async ({ page }) => {
  await routeDashboard(page, 3);
  await page.goto('/');

  await expect(page.getByRole('figure', { name: /3v3 rating chart/ })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Time at rating/ })).toBeChecked();
  await expect(page.getByText('· Needs 14 days')).toBeVisible();
  await expect(page.locator('.tier-share-text')).toHaveCount(0);
});
