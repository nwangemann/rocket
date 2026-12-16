import { expect, test } from '@playwright/test';

test('3v3 is the default tab and switching to 2v2 changes the current rating tile', async ({
  page,
}) => {
  await page.goto('/');
  const current = page.getByRole('region', { name: 'Current rating' });
  await expect(page.getByRole('tab', { name: '3v3' })).toHaveAttribute('aria-selected', 'true');
  await expect(current).toBeVisible();
  const before = await current.textContent();

  await page.getByRole('tab', { name: '2v2' }).click();
  await expect(page.getByRole('tab', { name: '2v2' })).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/\?p=11$/);
  await expect(current).not.toHaveText(before ?? '');
});

test('a playlist named in the address is the one shown', async ({ page }) => {
  await page.goto('/?p=10');
  await expect(page.getByRole('tab', { name: '1v1' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('region', { name: 'Current rating' })).toBeVisible();
});

test('the arrow keys move between tabs', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Current rating' })).toBeVisible();
  await page.getByRole('tab', { name: '3v3' }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: '2v2' })).toBeFocused();
  await expect(page.getByRole('tab', { name: '2v2' })).toHaveAttribute('aria-selected', 'true');
});

test('the tiles show the changes, the drawdown and the all-time peak', async ({ page }) => {
  await page.goto('/');
  for (const name of [
    '7-day change',
    '30-day change',
    '90-day change',
    '1-year change',
    'Drawdown from peak',
    'All-time peak',
  ])
    await expect(page.getByRole('region', { name })).toBeVisible();
});

test('another playlist with data is offered in the More select', async ({ page }) => {
  await page.goto('/');
  const more = page.getByRole('combobox', { name: 'More playlists' });
  await expect(more).toBeVisible();
  await more.selectOption({ label: 'Casual' });
  await expect(page).toHaveURL(/\?p=0$/);
  await expect(page.getByRole('region', { name: 'Current rating' })).toBeVisible();
});

test('one data request per load, and none for a change of playlist', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/') && pathname !== '/api/status') asked.push(pathname);
  });
  await page.goto('/');
  await expect(page.getByRole('figure', { name: /3v3 rating chart/ })).toBeVisible();
  await page.getByRole('tab', { name: '1v1' }).click();
  await expect(page.getByRole('figure', { name: /1v1 rating chart/ })).toBeVisible();
  expect(asked).toEqual(['/api/dashboard']);
});
