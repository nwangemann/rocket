import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Animations are off so the colours are read at rest, not part-way through a fade.
test.use({ reducedMotion: 'reduce' });

async function violations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  return results.violations.map((v) => ({
    id: v.id,
    nodes: v.nodes.map((n) => n.target.join(' ')).slice(0, 5),
  }));
}

async function ready(page: Page, path = '/') {
  await page.goto(path);
  await expect(page.getByRole('figure', { name: /rating chart/ })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Records' })).toBeVisible();
}

test('the dashboard has no accessibility violations', async ({ page }) => {
  await ready(page);
  expect(await violations(page)).toEqual([]);
});

test('the indicator choices have none', async ({ page }) => {
  await ready(page);
  await page.getByRole('radio', { name: 'Percentile' }).check();
  await expect(page.getByRole('figure', { name: /^Percentile chart/ })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('every playlist, the table view and compare mode have none', async ({ page }) => {
  await ready(page, '/?p=10');
  expect(await violations(page)).toEqual([]);
  await page.getByRole('checkbox', { name: 'Table' }).check();
  expect(await violations(page)).toEqual([]);
  await page.getByRole('checkbox', { name: 'Compare' }).check();
  await expect(page.getByRole('figure', { name: /^Change in rating/ })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('the day panel and the shortcuts list have none', async ({ page }) => {
  await ready(page);
  await page.getByRole('button', { name: 'Keys ?' }).click();
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press('Escape');

  await page
    .getByRole('region', { name: 'Calendar' })
    .locator('[role=gridcell][tabindex="0"]')
    .focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('the badge gallery has none', async ({ page }) => {
  await page.goto('/?gallery=badges');
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  expect(await violations(page)).toEqual([]);
});
