import { expect, test } from '@playwright/test';

test('the ticker lists the playlists, selects one on click and stops by hover, focus and button', async ({
  page,
}) => {
  await page.goto('/');
  const ticker = page.getByRole('region', { name: 'Playlists at a glance' });
  await expect(ticker).toBeVisible();
  const items = ticker.getByRole('button', { name: /^(1v1|2v2|3v3|Casual) [\d,]+/i });
  await expect(items).toHaveCount(4);
  await expect(items.first()).toHaveAccessibleName(
    /^1v1 [\d,]+ (up|down) \d+ \d+ (wins?|loss(es)?) in a row$/i,
  );
  await expect(ticker.getByRole('button', { name: /^3v3 [\d,]+/i })).toHaveAttribute(
    'aria-current',
    'true',
  );

  // A click selects the playlist. A moving item is never "stable" for the test, so stop the strip
  // first; a person's pointer stops it by hovering.
  const pause = ticker.getByRole('button', { name: 'Pause the ticker' });
  await pause.click();
  await ticker.getByRole('button', { name: /^2v2 [\d,]+/i }).click();
  await expect(page).toHaveURL(/\?p=11$/);
  await expect(page.getByRole('tab', { name: '2v2' })).toHaveAttribute('aria-selected', 'true');

  // It moves, and stops with the button, by hover and by focus. The pointer and the focus must
  // both be away from the strip for it to run.
  const track = ticker.locator('.ticker-track');
  const away = async () => {
    await page.mouse.move(600, 400);
    await page.evaluate('document.activeElement && document.activeElement.blur()');
  };
  await expect(pause).toHaveAttribute('aria-pressed', 'true');
  await expect(track).toHaveCSS('animation-play-state', 'paused');
  await pause.click();
  await expect(pause).toHaveAttribute('aria-pressed', 'false');
  await away();
  await expect(track).toHaveCSS('animation-play-state', 'running');

  await ticker.hover();
  await expect(track).toHaveCSS('animation-play-state', 'paused');
  await away();
  await expect(track).toHaveCSS('animation-play-state', 'running');

  await items.first().focus();
  await expect(track).toHaveCSS('animation-play-state', 'paused');
});

test('with reduced motion the ticker does not move', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const ticker = page.getByRole('region', { name: 'Playlists at a glance' });
  await expect(ticker.getByRole('button', { name: /^3v3 [\d,]+/i })).toBeVisible();
  await expect(ticker.locator('.ticker-track')).toHaveCSS('animation-name', 'none');
  await expect(ticker.getByRole('button', { name: 'Pause the ticker' })).toBeHidden();
});
