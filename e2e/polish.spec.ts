import { expect, test } from '@playwright/test';

/** Adds up the layout shifts the page reports, as the cumulative layout shift does. */
const WATCH_SHIFTS = `
  window.__shift = 0;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__shift += entry.value;
  }).observe({ type: 'layout-shift', buffered: true });
`;

for (const { width, height } of [
  { width: 1440, height: 900 },
  { width: 900, height: 900 },
]) {
  test(`the page does not shift while it loads at ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(WATCH_SHIFTS);
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'Records' })).toBeVisible();
    await expect(page.getByRole('figure', { name: /3v3 rating chart/ })).toBeVisible();
    // Let the fonts and the load-in sequence finish.
    await page.evaluate('document.fonts.ready.then(() => 0)');
    await page.waitForTimeout(1500);
    const shift = Number(await page.evaluate('window.__shift'));
    expect(shift).toBeLessThan(0.02);
  });
}

test('the load-in sequence plays once and a change of playlist does not replay it', async ({
  page,
}) => {
  await page.goto('/');
  const hero = page.getByRole('region', { name: 'Current rating' });
  await expect(hero).toBeVisible();
  // While the sequence runs the page carries the intro attribute and the hero rises.
  await expect(page.locator('html')).toHaveAttribute('data-intro', '');
  await expect(hero).toHaveCSS('animation-name', 'rise');
  // After it, the attribute is gone and a later load of the content does not animate.
  await expect(page.locator('html')).not.toHaveAttribute('data-intro', '', { timeout: 6000 });
  await page.getByRole('tab', { name: '1v1' }).click();
  await expect(page.getByRole('tab', { name: '1v1' })).toHaveAttribute('aria-selected', 'true');
  await expect(hero).toHaveCSS('animation-name', 'none');
});

test('with reduced motion the page does not animate on load or on a change of playlist', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const hero = page.getByRole('region', { name: 'Current rating' });
  await expect(hero).toBeVisible();
  await expect(hero).toHaveCSS('animation-name', 'none');
  await expect(hero).toHaveCSS('opacity', '1');
  // No view transition is started.
  await page.evaluate(`
    window.__transitions = 0;
    const original = document.startViewTransition?.bind(document);
    if (original) document.startViewTransition = (...args) => { window.__transitions += 1; return original(...args); };
  `);
  await page.getByRole('tab', { name: '2v2' }).click();
  await expect(page.getByRole('tab', { name: '2v2' })).toHaveAttribute('aria-selected', 'true');
  expect(Number(await page.evaluate('window.__transitions'))).toBe(0);
});

test('a change of playlist starts a view transition where the browser has them', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Records' })).toBeVisible();
  const supported = await page.evaluate("typeof document.startViewTransition === 'function'");
  test.skip(!supported, 'this browser has no View Transitions API');
  await page.evaluate(`
    window.__transitions = 0;
    const original = document.startViewTransition.bind(document);
    document.startViewTransition = (...args) => { window.__transitions += 1; return original(...args); };
  `);
  await page.getByRole('tab', { name: '2v2' }).click();
  await expect(page.getByRole('tab', { name: '2v2' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('figure', { name: /2v2 rating chart/ })).toBeVisible();
  expect(Number(await page.evaluate('window.__transitions'))).toBe(1);
  await expect(page).toHaveURL(/\?p=11$/);
});
