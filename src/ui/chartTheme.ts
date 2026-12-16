// Colours of the charts (the dark theme; the page's own colours are in index.css).

export const CHART_COLORS = {
  panel: '#131a2e',
  text: '#9aa6bf',
  grid: '#1d2640',
  line: '#4d9bff',
  ma7: '#e0a030',
  ma30: '#b48cf0',
  floor: '#6f7ea3',
  up: '#4cc38a',
  down: '#f0716b',
  band: '#5f9ea8',
  activity: '#3a4a75',
  marker: '#8ad0c0',
} as const;

/** Both charts reserve the same width for the price scale so their time axes line up. */
export const PRICE_SCALE_WIDTH = 72;
