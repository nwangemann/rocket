import { expect, test } from '@playwright/test';

test('compare mode overlays the three playlists, with the button or the C key', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  const toggle = page.getByRole('checkbox', { name: 'Compare' });
  await expect(page.getByRole('figure', { name: /3v3 rating chart/ })).toBeVisible();
  await expect(toggle).not.toBeChecked();

  // The button turns it on: one chart named for the change, a legend of three, no drawdown chart.
  await toggle.click();
  await expect(toggle).toBeChecked();
  const chart = page.getByRole('figure', { name: /^Change in rating since/ });
  await expect(chart).toBeVisible();
  const legend = page.getByRole('list', { name: 'Lines' });
  await expect(legend.getByRole('listitem')).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'Drawdown from peak' })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'MA 7' })).toHaveCount(0);

  // A range button re-bases the lines and keeps compare on.
  await page.getByRole('button', { name: '1Y', exact: true }).click();
  await expect(chart).toBeVisible();
  const label = await chart.getAttribute('aria-label');
  await page.getByRole('button', { name: '1M', exact: true }).click();
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(label);

  // The C key turns it off and on, from the page.
  await page.locator('body').click({ position: { x: 5, y: 300 } });
  await page.keyboard.press('c');
  await expect(toggle).not.toBeChecked();
  await expect(page.getByRole('figure', { name: /3v3 rating chart/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Drawdown from peak' })).toBeVisible();
  await page.keyboard.press('C');
  await expect(toggle).toBeChecked();

  expect(errors).toEqual([]);
});
