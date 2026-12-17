import { expect, test } from '@playwright/test';

test('the hero shows the rating, the rank and a boost gauge when the next tier floor is known', async ({
  page,
}) => {
  await page.goto('/?p=13');
  const hero = page.getByRole('region', { name: 'Current rating' });
  const gauge = hero.getByRole('img', { name: /\d+% of the way to Champion I/ });
  await expect(gauge).toBeVisible();
  const floors = /estimated from your own history: Diamond III from \d+, Champion I from \d+/;
  await expect(gauge).toHaveAccessibleName(floors);
  await expect(gauge).toHaveAttribute('title', floors);
  await expect(hero.locator('.gauge-estimate')).toHaveText('estimated');
  await expect(hero.locator('.hero-tier')).toHaveText('Diamond III');
  await expect(hero.locator('.hero-division')).toHaveText('Division IV');
});

test('the gauge is left out when a tier floor is unknown', async ({ page }) => {
  await page.goto('/?p=10');
  const hero = page.getByRole('region', { name: 'Current rating' });
  await expect(hero.locator('.hero-rating')).toBeVisible();
  await expect(hero.locator('.gauge-ring')).toHaveCount(0);
});

test('with reduced motion the numbers show their value at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?p=13');
  const rating = page.getByRole('region', { name: 'Current rating' }).locator('.hero-rating');
  await expect(rating).toHaveText('1058');
  await expect(page.locator('.hero-rating [aria-hidden]')).toHaveCount(0);
});

test('without reduced motion the numbers count up to their value', async ({ page }) => {
  await page.goto('/?p=13');
  await expect(
    page.getByRole('region', { name: 'Current rating' }).locator('.hero-rating'),
  ).toContainText('1058');
  await expect(page.getByRole('region', { name: '7-day change' })).toContainText(/[−+]\d+/);
});

test('the hero shows where the rating stands among players and the current streak', async ({
  page,
}) => {
  await page.goto('/?p=13');
  const hero = page.getByRole('region', { name: 'Current rating' });
  await expect(hero.locator('.hero-top')).toHaveText(/^Top \d+%$/);
  await expect(hero.locator('.streak')).toContainText(/[WL]\d+|in a row/);
});

test('a headline under the hero says what stands out', async ({ page }) => {
  await page.goto('/');
  const hero = page.getByRole('region', { name: 'Current rating' });
  await expect(hero.locator('.hero-headline')).toContainText(
    /New highest rating|in 30 days\.|below your peak|of the way to|in a row\./,
  );
});

test('the hero shows the latest results as a form guide', async ({ page }) => {
  await page.goto('/?p=11');
  const form = page.getByRole('region', { name: 'Current rating' }).locator('.form');
  await expect(form).toHaveAccessibleName(
    /^Last 10 matches, oldest first: .+\. \d+ wins?, \d+ loss(es)?\.$/,
  );
  await expect(form.locator('.form-pip')).toHaveCount(10);
});
