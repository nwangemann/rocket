import { expect, test } from '@playwright/test';

test('number keys pick the playlist, L W M the chart type, C compare and ? the list', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('figure', { name: /3v3 rating chart/ })).toBeVisible();
  await page.locator('body').click({ position: { x: 5, y: 300 } });

  await page.keyboard.press('1');
  await expect(page.getByRole('tab', { name: '1v1' })).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/\?p=10$/);
  await page.keyboard.press('2');
  await expect(page.getByRole('tab', { name: '2v2' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('3');
  await expect(page.getByRole('tab', { name: '3v3' })).toHaveAttribute('aria-selected', 'true');

  await page.keyboard.press('w');
  await expect(page.getByRole('radio', { name: 'Weekly candles' })).toBeChecked();
  await page.keyboard.press('m');
  await expect(page.getByRole('radio', { name: 'Monthly candles' })).toBeChecked();
  // The mode survives a change of playlist.
  await page.keyboard.press('1');
  await expect(page.getByRole('tab', { name: '1v1' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('radio', { name: 'Monthly candles' })).toBeChecked();
  await page.keyboard.press('l');
  await expect(page.getByRole('radio', { name: 'Line' })).toBeChecked();

  await page.keyboard.press('c');
  await expect(page.getByRole('checkbox', { name: 'Compare' })).toBeChecked();
  await page.keyboard.press('l');
  await expect(page.getByRole('checkbox', { name: 'Compare' })).not.toBeChecked();

  // The list opens with ?, closes with Escape and gives focus back.
  const opener = page.getByRole('button', { name: 'Keys ?' });
  await opener.focus();
  await page.keyboard.press('?');
  const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Close' })).toBeFocused();
  // Keys do nothing behind it.
  await page.keyboard.press('2');
  await expect(page.getByRole('tab', { name: '1v1' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(opener).toBeFocused();

  // The button opens it as well.
  await opener.click();
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('keys meant for a field are left alone', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('figure', { name: /3v3 rating chart/ })).toBeVisible();
  await page.getByRole('combobox', { name: 'More playlists' }).focus();
  // The select keeps its own keys (typing a letter picks an option); compare stays off.
  await page.keyboard.press('c');
  await page.keyboard.press('?');
  await expect(page.getByRole('checkbox', { name: 'Compare' })).not.toBeChecked();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
