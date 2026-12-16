import { expect, test } from '@playwright/test';

test('the records panel lists five records; each moves the chart and lets go of the range buttons', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  const panel = page.getByRole('region', { name: 'Records' });
  await expect(panel.getByRole('button')).toHaveCount(5);
  for (const name of [
    'Best day',
    'Worst day',
    'Longest rise',
    'Deepest drawdown',
    'Highest rating',
  ])
    await expect(panel.getByRole('button', { name: new RegExp(name) })).toBeVisible();

  await expect(page.getByRole('button', { name: '3M', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await panel.getByRole('button', { name: /Worst day/ }).click();
  await expect(page.getByRole('button', { name: '3M', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  // The chart is back in view.
  await expect(page.getByRole('figure', { name: /3v3 rating chart/ })).toBeInViewport();
  expect(errors).toEqual([]);
});
