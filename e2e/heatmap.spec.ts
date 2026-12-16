import { expect, test } from '@playwright/test';

test('the calendar heatmap has a cell a day, moves with the arrow keys and opens the day drawer', async ({
  page,
}) => {
  await page.goto('/');
  const grid = page.getByRole('grid', { name: /Daily rating change, Ranked Standard 3v3/ });
  await expect(grid).toBeVisible();
  const cells = grid.getByRole('gridcell');
  await expect(cells).toHaveCount(365);

  // One tab stop: the last day. The arrow keys move a week sideways or a day up and down.
  const stop = grid.locator('[role=gridcell][tabindex="0"]');
  await expect(stop).toHaveCount(1);
  await stop.focus();
  const first = await stop.getAttribute('aria-label');
  await page.keyboard.press('ArrowLeft');
  const second = await page.evaluate('document.activeElement?.getAttribute("aria-label")');
  expect(second).not.toBe(first);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[role=gridcell]:focus')).toHaveAttribute('aria-label', first ?? '');
  await page.keyboard.press('Home');
  await expect(page.locator('[role=gridcell]:focus')).not.toHaveAttribute(
    'aria-label',
    first ?? '',
  );

  // Enter on a day with a point opens the drawer; Escape gives the focus back to the cell.
  await page.locator('[role=gridcell][tabindex="0"]').focus();
  await page.keyboard.press('End');
  const label = String(await page.evaluate('document.activeElement?.getAttribute("aria-label")'));
  expect(label).toMatch(/^\w{3} \d+ \w{3} 2026: \d+/);
  await page.keyboard.press('Enter');
  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('heading', { level: 2 })).toHaveText(label.split(':')[0] ?? '');
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(page.locator('[role=gridcell]:focus')).toHaveAttribute('aria-label', label ?? '');

  // A click on a day with a point opens it as well; a day without one does not.
  await page.locator('[role=gridcell]:not([aria-label*="no rating"])').nth(5).click();
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('[role=gridcell][aria-label*="no rating"]').first().click();
  await expect(drawer).toHaveCount(0);
});
