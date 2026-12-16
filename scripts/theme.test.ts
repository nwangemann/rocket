import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHART_COLORS, CHART_TOKENS, TIER_COLORS } from '../src/ui/chartTheme.ts';

const css = readFileSync('src/ui/theme/tokens.css', 'utf8');

function token(name: string): string {
  const match = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  if (!match?.[1]) throw new Error(`token ${name} not found`);
  return match[1].toLowerCase();
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (channels[0] ?? 0) + 0.7152 * (channels[1] ?? 0) + 0.0722 * (channels[2] ?? 0);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

describe('colour tokens', () => {
  // Every pair used for text must reach WCAG AA (4.5:1) on its background.
  const textPairs: [string, string][] = [
    ['--text', '--bg-0'],
    ['--text', '--bg-1'],
    ['--text', '--bg-2'],
    ['--text-dim', '--bg-0'],
    ['--text-dim', '--bg-1'],
    ['--text-dim', '--bg-2'],
    ['--blue', '--bg-0'],
    ['--blue', '--bg-1'],
    ['--blue', '--bg-2'],
    ['--orange', '--bg-0'],
    ['--orange', '--bg-1'],
    ['--orange', '--bg-2'],
    ['--boost', '--bg-0'],
    ['--boost', '--bg-1'],
    ['--bg-0', '--blue'],
    ['--bg-0', '--orange'],
  ];
  it.each(textPairs)('%s on %s passes AA for text', (fg, bg) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5);
  });

  // Graphics (badges, lines, floor labels) need 3:1 against the panel.
  it.each([
    '--tier-unranked',
    '--tier-bronze',
    '--tier-silver',
    '--tier-gold',
    '--tier-platinum',
    '--tier-diamond',
    '--tier-champion',
    '--tier-grand-champion',
    '--tier-supersonic',
    '--line',
  ])('%s is visible on the panel background', (name) => {
    const minimum = name === '--line' ? 1.3 : 3;
    expect(contrast(token(name), token('--bg-1'))).toBeGreaterThanOrEqual(minimum);
  });

  it('tier colours repeat the tier tokens', () => {
    for (const [family, value] of Object.entries(TIER_COLORS))
      expect(value.toLowerCase()).toBe(token(`--tier-${family}`));
  });

  it('chart colours repeat the tokens', () => {
    for (const [key, name] of Object.entries(CHART_TOKENS)) {
      const value = CHART_COLORS[key as keyof typeof CHART_COLORS];
      expect(value.toLowerCase()).toBe(token(name));
    }
  });
});
