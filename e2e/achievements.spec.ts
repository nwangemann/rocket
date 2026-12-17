import { expect, test } from '@playwright/test';

test('the achievements cabinet lists earned and open marks, and a dated one moves the chart', async ({
  page,
}) => {
  await page.goto('/?p=11');
  const panel = page.getByRole('region', { name: 'Achievements' });
  await expect(panel.getByText(/^\d+ of \d+ earned$/)).toBeVisible();
  const champion = panel.getByRole('button', { name: /Champion.*Earned: \d+ \w+ 2026/ });
  await expect(champion).toBeVisible();
  await expect(panel.getByText('Grand Champion', { exact: true })).toBeVisible();
  await expect(panel.locator('.mark-locked').first()).toContainText('Not earned:');
  await champion.click();
  // A record or a mark takes over the range: no range button stays pressed.
  await expect(page.getByRole('button', { name: '3M', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});
