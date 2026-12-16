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
} as const;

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
};

/** Both charts reserve the same width for the price scale so their time axes line up. */
export const PRICE_SCALE_WIDTH = 72;
