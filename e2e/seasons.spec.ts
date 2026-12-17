import { expect, test } from '@playwright/test';

const number = (text: string | null) => Number(/\d+/.exec(text ?? '')?.[0]);

test('the seasons table lists the past seasons of the selected playlist, newest first', async ({
  page,
}) => {
  await page.goto('/');
  // The shelf of cards is the default view; the Table toggle shows the plain table.
  await page.getByRole('checkbox', { name: 'Table' }).check();
  const table = page.getByRole('table', { name: /Past seasons, Ranked Standard 3v3/ });
  await expect(table).toBeVisible();
  await expect(table.getByRole('columnheader')).toHaveText([
    'Season',
    'Final rating',
    'Rank',
    'Matches',
    'Season peak',
  ]);
  expect(await table.getByRole('row').count()).toBeGreaterThan(5);
  const first = await table.getByRole('rowheader').first().textContent();
  const second = await table.getByRole('rowheader').nth(1).textContent();
  expect(number(first)).toBeGreaterThan(number(second));

  await page.getByRole('tab', { name: '1v1' }).click();
  await expect(page.getByRole('table', { name: /Ranked Duel 1v1/ })).toBeVisible();
});

test('the lifetime tiles show the totals and the goal rate', async ({ page }) => {
  await page.goto('/');
  const lifetime = page.getByRole('region', { name: 'Lifetime' });
  for (const name of ['Wins', 'Goals', 'Assists', 'Saves', 'Shots', 'MVPs', 'Goals per shot'])
    await expect(lifetime.getByRole('group', { name, exact: true })).toBeVisible();
  await expect(lifetime.getByRole('group', { name: 'Goals per shot', exact: true })).toContainText(
    '%',
  );
  await expect(lifetime.getByRole('group', { name: 'Goals', exact: true })).toContainText(
    /\d\.\d per counted match in the last 30 days, (up|down|the same)/,
  );
});

test('tabs, ranges, modes and toggles work from the keyboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('tab', { name: '3v3' })).toHaveAttribute('aria-selected', 'true');

  // The menu arrives with the data.
  await expect(page.getByRole('combobox', { name: 'More playlists' })).toBeVisible();

  // Only the selected tab is a tab stop; the others are reached with the arrow keys.
  await page.getByRole('tab', { name: '3v3' }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: 'More playlists' })).toBeFocused();

  await page.getByRole('button', { name: '1M', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: '1M', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.getByRole('radio', { name: 'Line' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: 'Weekly candles' })).toBeChecked();

  await page.getByRole('checkbox', { name: 'Bands' }).focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('checkbox', { name: 'Bands' })).toBeChecked();
});
