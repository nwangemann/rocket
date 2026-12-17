import { expect, test } from '@playwright/test';

test('a click on the chart opens the day drawer; it steps between days, closes with Escape and gives focus back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.goto('/');
  const chart = page.locator('.chart').first();
  await expect(chart.locator('canvas').first()).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  const box = await chart.boundingBox();
  if (!box) throw new Error('no chart');
  await page.mouse.click(box.x + box.width * 0.6, box.y + 150);

  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  const title = drawer.getByRole('heading', { level: 2 });
  await expect(title).toContainText(/20\d\d/);
  await expect(drawer.getByText('Lifetime changes')).toBeVisible();
  await expect(drawer.getByText('Goals')).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Close' })).toBeFocused();

  const first = (await title.textContent()) ?? '';
  await drawer.getByRole('button', { name: 'Next day' }).click();
  await expect(title).not.toHaveText(first);
  await drawer.getByRole('button', { name: 'Previous day' }).click();
  await expect(title).toHaveText(first);

  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(page.locator('.chart-stack')).toBeFocused();

  // The backdrop closes it too.
  await page.mouse.move(box.x + box.width * 0.4, box.y - 30);
  await page.mouse.move(box.x + box.width * 0.4, box.y + 140, { steps: 5 });
  await page.mouse.move(box.x + box.width * 0.4, box.y + 150, { steps: 3 });
  await page.mouse.down();
  await page.mouse.up();
  await expect(drawer).toBeVisible();
  await page.mouse.click(20, 400);
  await expect(drawer).toHaveCount(0);

  // The last day of the demo has a sync before it, so its changes come with rates.
  await page.locator('.heatmap [role="gridcell"][tabindex="0"]').click();
  await expect(drawer.getByText('Rates are per counted match.')).toBeVisible();
  await expect(drawer.getByText(/\d\.\d \/ match/).first()).toBeVisible();
  await page.keyboard.press('Escape');
});
