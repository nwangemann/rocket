import { expect, test } from '@playwright/test';

test('the optional panels show until switched off in the footer, and the choice is kept', async ({
  page,
}) => {
  await page.goto('/?p=13');
  const boss = page.getByRole('region', { name: 'Boss fights' });
  const sheet = page.getByRole('region', { name: 'Character sheet' });
  await expect(boss.getByText(/^\d+ of \d+ beaten$/)).toBeVisible();
  await expect(sheet.getByText('Striker', { exact: true })).toBeVisible();
  await expect(sheet.locator('.attribute')).toHaveCount(6);

  const bossSwitch = page.getByRole('button', { name: 'Boss fights' });
  const sheetSwitch = page.getByRole('button', { name: 'Character sheet' });
  await expect(bossSwitch).toHaveAttribute('aria-pressed', 'true');
  await bossSwitch.click();
  await expect(boss).toHaveCount(0);
  await expect(sheet).toBeVisible();

  await page.reload();
  await expect(bossSwitch).toHaveAttribute('aria-pressed', 'false');
  await expect(sheet).toBeVisible();
  await expect(boss).toHaveCount(0);
  await bossSwitch.click();
  await expect(boss).toBeVisible();
  await sheetSwitch.click();
  await expect(sheet).toHaveCount(0);
});

test('a fallen boss says when and after how many attempts, and moves the chart', async ({
  page,
}) => {
  await page.goto('/?p=13');
  const boss = page.getByRole('region', { name: 'Boss fights' });
  await expect(boss.locator('.mark-locked')).toContainText('Not beaten:');
  const fallen = boss.getByRole('button', { name: /Diamond I\b.*Beaten: Fell on \d+ \w+ 2026/ });
  await expect(fallen).toContainText(/First try|After \d+ failed attempts?/);
  await fallen.click();
  await expect(page.getByRole('button', { name: '3M', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});

test('weekly quests list up to three goals for the week of the latest sync', async ({ page }) => {
  await page.goto('/');
  const quests = page.getByRole('region', { name: 'Weekly quests' });
  await expect(quests.getByText(/^\d of 3 done$/)).toBeVisible();
  await expect(quests.getByText(/^Week of \d+ \w+ 2026/)).toBeVisible();
  await expect(quests.locator('.mark')).toHaveCount(3);
  await expect(quests.getByText(/^Reach /)).toBeVisible();
  await expect(quests.getByText(/^Win \d+$/)).toBeVisible();
  await expect(quests.getByText(/^Beat your /)).toBeVisible();
  await expect(quests.getByText(/^The week before: \d of \d done\.$/)).toBeVisible();
});

test('experience shows the level from lifetime wins and the season bars', async ({ page }) => {
  await page.goto('/');
  const panel = page.getByRole('region', { name: 'Experience' });
  await expect(panel.getByText(/^Level \d+$/)).toBeVisible();
  await expect(panel.getByText(/^[\d,]+ lifetime wins · \d+ of \d+ to level \d+$/)).toBeVisible();
  await expect(panel.getByText(/matches towards the next 50$/)).toBeVisible();
  await expect(panel.locator('.xp-seasons li').first()).toContainText(/\d+ matches · \d+ to \d+/);
});

test('the player card describes the playlist in words and saves as a picture', async ({ page }) => {
  await page.goto('/?p=13');
  const panel = page.getByRole('region', { name: 'Player card' });
  const card = panel.getByRole('img');
  await expect(card).toHaveAttribute(
    'aria-label',
    /^DemoPlayer, Ranked Standard 3v3: rating \d+, .*Striker \d+.*Season \d+: \d+ matches.* as of \d+ \w+ 2026\.$/,
  );
  const download = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Save image' }).click();
  expect((await download).suggestedFilename()).toBe('rocket-card-13.png');
});

test('market readings give momentum, swing, support and resistance', async ({ page }) => {
  await page.goto('/?p=13');
  const panel = page.getByRole('region', { name: 'Market readings' });
  await expect(panel.locator('.reading')).toHaveCount(4);
  await expect(panel.getByText('Momentum', { exact: true })).toBeVisible();
  await expect(panel.getByText(/^±\d+ a day$/)).toBeVisible();
  await expect(panel.getByText(/^\d+–\d+$/).first()).toBeVisible();
});

test('splits name the best and worst weekday and the day after a big day', async ({ page }) => {
  await page.goto('/?p=13');
  const panel = page.getByRole('region', { name: 'Splits' });
  await expect(panel.locator('.reading')).toHaveCount(4);
  await expect(panel.getByText('Best weekday', { exact: true })).toBeVisible();
  await expect(panel.getByText(/day$/).first()).toBeVisible();
  await expect(panel.getByText('After a +20 day', { exact: true })).toBeVisible();
});

test('rivalry gives the gap between 2v2 and 3v3 and the playlist carrying the season', async ({
  page,
}) => {
  await page.goto('/');
  const panel = page.getByRole('region', { name: 'Rivalry' });
  await expect(panel.locator('.reading')).toHaveCount(4);
  await expect(panel.getByText(/ahead$|^Level$/).first()).toBeVisible();
  await expect(panel.getByText(/since the season began on \d+ \w+ 2026/)).toBeVisible();
});

test('pace gives the change a week, a range four weeks on and the way to the peak', async ({
  page,
}) => {
  await page.goto('/?p=13');
  const panel = page.getByRole('region', { name: 'Pace and projection' });
  await expect(panel.locator('.reading')).toHaveCount(3);
  await expect(panel.getByText(/^[+−]?\d+ a week$/)).toBeVisible();
  await expect(panel.getByText(/^\d+–\d+$/)).toBeVisible();
  await expect(panel.getByText(/reached on \d+ \w+ \d{4}$/)).toBeVisible();
});

test('the season report card grades each playlist and states the rule', async ({ page }) => {
  await page.goto('/');
  const panel = page.getByRole('region', { name: 'Season report card' });
  await expect(panel.getByText(/graded from a score out of 100/)).toBeVisible();
  const standard = panel.locator('.reading').filter({ hasText: 'Ranked Standard 3v3' });
  await expect(standard.locator('.reading-value')).toHaveText(/^[A-E]$/);
  await expect(standard.locator('.reading-detail')).toHaveText(/\d+ matches · score \d+$/);
});

test('the year in review gives the change, the best month and the days played', async ({
  page,
}) => {
  await page.goto('/?p=13');
  const panel = page.getByRole('region', { name: 'Year in review' });
  await expect(panel.locator('.reading')).toHaveCount(6);
  await expect(panel.getByText(/^\d+ \w+ \d{4} to \d+ \w+ 2026$/)).toBeVisible();
  await expect(panel.getByText(/^[A-Z][a-z]+ 202\d$/).first()).toBeVisible();
  await expect(panel.getByText('Of the last 365', { exact: true })).toBeVisible();
});

test('mood lights mark the page with the week of the playlist until switched off', async ({
  page,
}) => {
  await page.goto('/?p=13');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-mood', /^(up|down)$/);
  await page.getByRole('button', { name: 'Mood lights' }).click();
  await expect(root).not.toHaveAttribute('data-mood');
});
