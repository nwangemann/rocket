import { expect, test } from '@playwright/test';

test('the badge gallery shows every tier with a text alternative', async ({ page }) => {
  await page.goto('/?gallery=badges');
  await expect(page.getByRole('heading', { name: 'Rank badges' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Diamond III, Division II' }).first()).toBeVisible();
  await expect(page.getByRole('img', { name: 'Supersonic Legend' }).first()).toBeVisible();
  await expect(page.getByRole('img', { name: 'Unranked' }).first()).toBeVisible();
  await expect(page.locator('.gallery-row')).toHaveCount(23);
});
