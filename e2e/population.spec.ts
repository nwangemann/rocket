import { expect, test } from '@playwright/test';

test('the population panel shows where the player stands', async ({ page }) => {
  await page.goto('/');
  const panel = page.getByRole('region', { name: 'Where you stand' });
  await expect(panel).toContainText(/\d+\.\d% of players are below you/);
  await expect(panel).toContainText(/Tracker: Top \d+%/);
  await expect(
    panel.getByRole('img', { name: /players by tier and division; you are / }),
  ).toBeVisible();
  await expect(panel).toContainText(/faint dots: your place at the \d+ earlier syncs\./);
});

test('without a distribution the population panel is left out', async ({ page }) => {
  await page.route('**/api/dashboard*', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as object;
    await route.fulfill({ response, json: { ...body, populations: [] } });
  });
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Playstyle' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Where you stand' })).toHaveCount(0);
});
