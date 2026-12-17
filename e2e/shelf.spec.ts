import { expect, test } from '@playwright/test';

test('the season shelf shows cards, newest first, and the Table toggle swaps to the table', async ({
  page,
}) => {
  await page.goto('/');
  const shelf = page.getByRole('list', { name: /Past seasons, Ranked Standard 3v3, newest first/ });
  await expect(shelf).toBeVisible();
  const cards = shelf.getByRole('listitem');
  expect(await cards.count()).toBeGreaterThan(5);
  await expect(cards.first().getByRole('heading')).toHaveText(/Season \d+/);
  await expect(cards.first()).toContainText('Peak');
  await expect(cards.first()).toContainText('Matches');
  await expect(page.getByRole('table', { name: /Past seasons/ })).toHaveCount(0);

  const toggle = page.getByRole('checkbox', { name: 'Table' });
  await toggle.check();
  await expect(shelf).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Scroll to .* seasons/ })).toHaveCount(0);
  await expect(page.getByRole('table', { name: /Past seasons/ })).toBeVisible();
  await toggle.uncheck();
  await expect(shelf).toBeVisible();

  // The arrows sit in the panel header, clear of the cards.
  const arrow = await page.getByRole('button', { name: 'Scroll to older seasons' }).boundingBox();
  const cardRow = await shelf.boundingBox();
  expect(arrow!.y + arrow!.height).toBeLessThanOrEqual(cardRow!.y);

  // The arrows scroll the row; the row itself takes the arrow keys.
  const left = () => page.evaluate("document.querySelector('.shelf-row').scrollLeft");
  const before = Number(await left());
  await page.getByRole('button', { name: 'Scroll to older seasons' }).click();
  await expect.poll(left).toBeGreaterThan(before + 50);
  await shelf.focus();
  await expect(shelf).toBeFocused();
});

test('the career arc draws every season above the shelf and says it in words', async ({ page }) => {
  await page.goto('/');
  const arc = page.getByRole('img', { name: /^Career, Ranked Standard 3v3: \d+ seasons/ });
  await expect(arc).toBeVisible();
  await expect(arc).toHaveAccessibleName(/so far/);
  await expect(arc.locator('rect.career-bar')).toHaveCount(13);
});
