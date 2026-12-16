import { expect, test } from '@playwright/test';

test('the rating chart draws, keeps its attribution link and has range and overlay controls', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  const chart = page.getByRole('img', { name: /3v3 rating chart/ });
  await expect(chart).toBeVisible();
  await expect(chart.locator('canvas').first()).toBeVisible();
  await expect(chart.locator('a[href^="https://www.tradingview.com"]')).toHaveCount(1);

  await expect(page.getByRole('button', { name: '3M', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  for (const range of ['1M', '6M', '1Y', 'All']) {
    await page.getByRole('button', { name: range, exact: true }).click();
    await expect(page.getByRole('button', { name: range, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  }

  await expect(page.getByRole('checkbox', { name: 'Events' })).toBeChecked();
  for (const name of ['MA 7', 'MA 30', 'Tier floors', 'Events']) {
    const box = page.getByRole('checkbox', { name });
    await box.click();
    await box.click();
  }
  await expect(page.getByRole('checkbox', { name: 'Tier floors' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Events' })).toBeChecked();
  await expect(
    page.getByText('The band along the bottom shows your tier over time.'),
  ).toBeVisible();

  await page.getByRole('tab', { name: '1v1' }).click();
  await expect(page.getByRole('img', { name: /1v1 rating chart/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('the chart modes, the bands toggle and the drawdown chart work without errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await expect(page.getByRole('img', { name: /Drawdown chart/ })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Line' })).toBeChecked();

  for (const mode of ['Weekly candles', 'Monthly candles', 'Line']) {
    await page.getByRole('radio', { name: mode }).check();
    await expect(page.getByRole('radio', { name: mode })).toBeChecked();
    await page.getByRole('checkbox', { name: 'Bands' }).check();
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Bands' }).uncheck();
  }
  await expect(page.locator('.chart canvas').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('one crosshair and one tooltip follow the mouse over both charts', async ({ page }) => {
  await page.goto('/');
  const charts = page.locator('.chart');
  await expect(charts.nth(1).locator('canvas').first()).toBeVisible();
  const tooltip = page.locator('.chart-tooltip');
  await expect(tooltip).toHaveCount(0);

  await page.setViewportSize({ width: 1280, height: 1400 });
  await expect(charts.first().locator('canvas').first()).toBeVisible();
  const main = await charts.first().boundingBox();
  if (!main) throw new Error('no main chart');
  await page.mouse.move(main.x + main.width * 0.5, main.y + 150);
  await expect(tooltip).toHaveCount(1);
  await expect(tooltip).toContainText(/20\d\d/);
  await expect(tooltip).toContainText(/since the previous point/);

  const drawdown = await charts.nth(1).boundingBox();
  if (!drawdown) throw new Error('no drawdown chart');
  await page.mouse.move(drawdown.x + drawdown.width * 0.3, drawdown.y + 80);
  await expect(tooltip).toHaveCount(1);

  await page.mouse.move(main.x - 40, main.y - 40);
  await expect(tooltip).toHaveCount(0);

  await page.getByRole('radio', { name: 'Weekly candles' }).check({ force: true });
  await page.mouse.move(main.x + main.width * 0.5, main.y + 150);
  await expect(tooltip).toContainText(/Week of/);
});
