import { expect, test } from '@playwright/test';

// These tests measure the charts by position: load the dashboard without the session report card.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/dashboard*', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as Record<string, unknown>;
    await route.fulfill({ response, json: { ...body, report: null } });
  });
});

test('the rating chart draws, keeps its attribution link and has range and overlay controls', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  const chart = page.getByRole('figure', { name: /3v3 rating chart/ });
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
  await expect(page.getByRole('figure', { name: /1v1 rating chart/ })).toBeVisible();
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
  await expect(page.getByRole('figure', { name: /Drawdown chart/ })).toBeVisible();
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

test('the navigator follows the range buttons and sets the range by mouse and keyboard', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.goto('/');
  const window = page.getByRole('slider', { name: 'Visible range' });
  await expect(window).toBeVisible();
  await expect(window).toHaveAttribute('aria-valuetext', /to 15 Dec 2026$/);
  const pressed = page.locator('.chart-controls [aria-pressed="true"]');
  await expect(pressed).toHaveCount(1);

  // The range buttons move the window.
  await page.getByRole('button', { name: '1M', exact: true }).click();
  const month = (await window.getAttribute('aria-valuetext')) ?? '';
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(window).not.toHaveAttribute('aria-valuetext', month);
  await expect(window).toHaveAttribute('aria-valuenow', '0');

  // Arrow keys slide it, shift and an arrow resize it, and the buttons let go.
  await page.getByRole('button', { name: '6M', exact: true }).click();
  await expect(window).not.toHaveAttribute('aria-valuenow', '0');
  await window.focus();
  const before = await window.getAttribute('aria-valuetext');
  await page.keyboard.press('Home');
  await expect(window).toHaveAttribute('aria-valuenow', '0');
  await expect(pressed).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect(window).not.toHaveAttribute('aria-valuenow', '0');
  const slid = await window.getAttribute('aria-valuetext');
  expect(slid).not.toBe(before);
  await page.keyboard.press('Shift+ArrowRight');
  await expect(window).not.toHaveAttribute('aria-valuetext', slid ?? '');
  await page.keyboard.press('End');
  await expect(window).toHaveAttribute('aria-valuetext', /to 15 Dec 2026$/);

  // Dragging the window slides it.
  await page.getByRole('button', { name: '3M', exact: true }).click();
  const box = await window.boundingBox();
  if (!box) throw new Error('no window');
  const text = await window.getAttribute('aria-valuetext');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 150, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(window).not.toHaveAttribute('aria-valuetext', text ?? '');
  await expect(pressed).toHaveCount(0);

  // Clicking a range button again brings the window back.
  await page.getByRole('button', { name: '3M', exact: true }).click();
  await expect(window).toHaveAttribute('aria-valuetext', text ?? '');
});

test('every day has a slot, and a day without a point reads the nearest one', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.goto('/');
  await page.getByRole('button', { name: '1M', exact: true }).click();
  const window = page.getByRole('slider', { name: 'Visible range' });
  await expect(window).toHaveAttribute('aria-valuetext', '15 Nov 2026 to 15 Dec 2026');

  const tooltip = page.locator('.chart-tooltip');
  // The navigator strip is exactly as wide as the plot; one month has 31 slots.
  const plot = await page.locator('.navigator-track').boundingBox();
  const charts = page.locator('.chart');
  for (const index of [0, 1]) {
    const box = await charts.nth(index).boundingBox();
    if (!plot || !box) throw new Error('no chart');
    const days = new Set<string>();
    for (let slot = 0; slot < 31; slot += 1) {
      await page.mouse.move(plot.x + (plot.width * (slot + 0.5)) / 31, box.y + 80);
      await expect(tooltip).toHaveCount(1);
      days.add((await tooltip.innerText()).split('\n')[0] ?? '');
    }
    // Fewer days with a point than slots: the empty ones read a neighbour.
    expect(days.size).toBeGreaterThan(5);
    expect(days.size).toBeLessThan(31);
  }
});

test('in the candle modes the range buttons show whole candles and the navigator exact days', async ({
  page,
}) => {
  await page.goto('/');
  const window = page.getByRole('slider', { name: 'Visible range' });
  const button = (name: string) => page.getByRole('button', { name, exact: true });

  await page.getByRole('radio', { name: 'Weekly candles' }).check();
  await button('3M').click();
  await button('6M').click();
  await expect(window).toHaveAttribute('aria-valuetext', '15 Jun 2026 to 15 Dec 2026');
  await page.getByRole('radio', { name: 'Monthly candles' }).check();
  await button('3M').click();
  await expect(window).toHaveAttribute('aria-valuetext', '1 Sep 2026 to 15 Dec 2026');
  await button('6M').click();
  await expect(window).toHaveAttribute('aria-valuetext', '1 Jun 2026 to 15 Dec 2026');

  // A view set by hand keeps its days when the chart type changes.
  await window.focus();
  await page.keyboard.press('ArrowLeft');
  const days = '12 May 2026 to 25 Nov 2026';
  await expect(window).toHaveAttribute('aria-valuetext', days);
  for (const mode of ['Weekly candles', 'Line', 'Monthly candles']) {
    await page.getByRole('radio', { name: mode }).check();
    await expect(page.getByRole('radio', { name: mode })).toBeChecked();
    await expect(window).toHaveAttribute('aria-valuetext', days);
  }
});

test('changing the chart type quickly keeps the days in view', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const window = page.getByRole('slider', { name: 'Visible range' });
  await page.getByRole('button', { name: '6M', exact: true }).click();
  await window.focus();
  await page.keyboard.press('ArrowLeft');
  const days = '29 May 2026 to 27 Nov 2026';
  await expect(window).toHaveAttribute('aria-valuetext', days);
  for (let round = 0; round < 3; round += 1)
    for (const key of ['w', 'l', 'm', 'l', 'w', 'm']) await page.keyboard.press(key);
  await page.keyboard.press('l');
  await expect(window).toHaveAttribute('aria-valuetext', days);
  expect(errors).toEqual([]);
});

test('the indicator chart offers four series and keeps the choice across playlists', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.goto('/');
  await expect(page.getByRole('radio', { name: 'Drawdown' })).toBeChecked();
  const window = page.getByRole('slider', { name: 'Visible range' });
  const days = await window.getAttribute('aria-valuetext');
  const tooltip = page.locator('.chart-tooltip');

  for (const [name, heading] of [
    ['Matches', 'Matches played'],
    ['Percentile', 'Percentile'],
    ['Win rate', 'Win rate, last 30 days'],
    ['Daily change', 'Daily change'],
  ] as const) {
    await page.getByRole('radio', { name }).check();
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    const figure = page.getByRole('figure', { name: new RegExp(`^${name} chart`) });
    await expect(figure.locator('canvas').first()).toBeVisible();
    await expect(page.getByText('Needs syncs')).toHaveCount(0);
    // The days in view stay, and the crosshair is still shared.
    await expect(window).toHaveAttribute('aria-valuetext', days ?? '');
    const box = await figure.boundingBox();
    if (!box) throw new Error('no indicator chart');
    await page.mouse.move(box.x + box.width * 0.6, box.y + 80);
    await expect(tooltip).toHaveCount(1);
  }

  await page.getByRole('tab', { name: '2v2' }).click();
  await expect(page.getByRole('radio', { name: 'Daily change' })).toBeChecked();
  await expect(page.getByRole('figure', { name: /^Daily change chart/ })).toBeVisible();
  expect(errors).toEqual([]);
});
