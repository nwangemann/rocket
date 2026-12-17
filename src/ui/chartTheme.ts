import { CrosshairMode, LineStyle } from 'lightweight-charts';
import type { TierFamily } from './rankBadge.ts';
import { badgeShape } from './rankBadge.ts';

// Colours of the charts. The library needs literal colours, so these repeat the tokens in
// ui/theme/tokens.css; a test keeps the two in step.

export const CHART_COLORS = {
  panel: '#0E1526',
  text: '#8FA3C8',
  grid: '#1B2742',
  border: '#26365C',
  line: '#2F9BFF',
  ma7: '#FFD23F',
  ma30: '#A855F7',
  floor: '#8FA3C8',
  up: '#2F9BFF',
  down: '#FF8A1F',
  band: '#8FA3C8',
  activity: 'rgba(47, 155, 255, 0.35)',
  marker: '#FFD23F',
  areaTop: 'rgba(47, 155, 255, 0.34)',
  areaBottom: 'rgba(47, 155, 255, 0)',
  glow: 'rgba(47, 155, 255, 0.85)',
  crosshair: 'rgba(143, 163, 200, 0.55)',
  label: '#17223B',
  timeAtRating: 'rgba(143, 163, 200, 0.14)',
} as const;

/** Tier family colours; the test compares them with the `--tier-*` tokens. */
export const TIER_COLORS: Readonly<Record<TierFamily, string>> = {
  unranked: '#6B7A99',
  bronze: '#B8763E',
  silver: '#B9C4D6',
  gold: '#F2C230',
  platinum: '#5FD4E6',
  diamond: '#3B82F6',
  champion: '#A855F7',
  'grand-champion': '#EF4444',
  supersonic: '#F5F5FF',
};

/** The colour of a tier's family, for floor lines and the journey ribbon. */
export function tierColor(tierId: number | null): string {
  return TIER_COLORS[badgeShape(tierId ?? 0, null).family];
}

/** Tokens each colour repeats; the test compares them with `tokens.css`. */
export const CHART_TOKENS: Readonly<Record<string, string>> = {
  panel: '--bg-1',
  text: '--text-dim',
  border: '--line',
  line: '--blue',
  ma7: '--boost',
  ma30: '--tier-champion',
  floor: '--text-dim',
  up: '--blue',
  down: '--orange',
  band: '--text-dim',
  marker: '--boost',
  label: '--bg-2',
};

/** Both charts reserve the same width for the price scale so their time axes line up. */
export const PRICE_SCALE_WIDTH = 72;

/** Days are narrow on a calendar axis: the library's smallest width would cut off a long history. */
export const TIME_SCALE_OPTIONS = {
  borderColor: CHART_COLORS.border,
  minBarSpacing: 0.05,
} as const;

/** Crosshair look shared by both charts: dashed hairlines and dark labels with a blue edge. */
export const CROSSHAIR_OPTIONS = {
  mode: CrosshairMode.Magnet,
  vertLine: {
    color: CHART_COLORS.crosshair,
    width: 1,
    style: LineStyle.Dashed,
    labelBackgroundColor: CHART_COLORS.label,
  },
  horzLine: {
    color: CHART_COLORS.crosshair,
    width: 1,
    style: LineStyle.Dashed,
    labelBackgroundColor: CHART_COLORS.label,
  },
} as const;
